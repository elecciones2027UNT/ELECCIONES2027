let barChart;
let pieChart;

// Escuchar cambios de filtro
document.getElementById('filtro-distrito').addEventListener('change', () => {
    // Al cambiar distrito, reiniciar centro y jrv
    document.getElementById('filtro-centro').style.display = 'none';
    document.getElementById('filtro-centro').innerHTML = '<option value="TODOS">Todos los centros de votación</option>';
    document.getElementById('filtro-jrv').style.display = 'none';
    document.getElementById('filtro-jrv').innerHTML = '<option value="TODOS">Todas las JRV</option>';
    cargarDatos();
});

document.getElementById('filtro-centro').addEventListener('change', () => {
    // Al cambiar centro, reiniciar jrv
    document.getElementById('filtro-jrv').style.display = 'none';
    document.getElementById('filtro-jrv').innerHTML = '<option value="TODOS">Todas las JRV</option>';
    cargarDatos(true); // true indica que no recargamos de BD, solo filtramos local (opcional, pero para mantener simple llamaremos DB o re-filtramos)
});

document.getElementById('filtro-jrv').addEventListener('change', () => {
    cargarDatos(true);
});

let globalActas = [];
let globalVotos = [];
let lastResultados = [];
let lastTotalVotos = 0;
let lastActasCount = 0;

async function iniciarDashboard() {
    configurarGraficos();

    // Cargar configuración de partidos desde la base de datos para usar las fotos/nombres configurados en Superadmin
    const { data: dbPartidos, error } = await window.db.from('partidos').select('*').order('id');
    if (!error && dbPartidos && dbPartidos.length > 0) {
        window.PARTIDOS = window.PARTIDOS.map(p => { const dbP = dbPartidos.find(x => x.id === p.id); return dbP ? {...p, ...dbP} : p; });
    }

    await cargarDatos();

    // Configuración de Supabase Realtime para saturar de información viva
    window.db
        .channel('db-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'votos' }, () => { cargarDatos(false); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'actas' }, () => { cargarDatos(false); })
        .subscribe();
}

async function cargarDatos(onlyLocalFilter = false) {
    const filtroDistrito = document.getElementById('filtro-distrito').value;
    const filtroCentro = document.getElementById('filtro-centro').value;
    const filtroJrv = document.getElementById('filtro-jrv').value;

    if (!onlyLocalFilter) {
        // 1. Cargar Actas del Distrito
        let queryActas = window.db.from('actas').select('*, usuarios(nombre_completo, foto_perfil)').order('created_at', { ascending: false });
        if (filtroDistrito !== 'GENERAL') queryActas = queryActas.eq('distrito', filtroDistrito);

        const { data: actas } = await queryActas;
        globalActas = actas || [];

        // 2. Cargar Votos de esas actas
        const idsActas = globalActas.map(a => a.id);
        let queryVotos = window.db.from('votos').select('cantidad, partido_id, acta_id');

        if (idsActas.length > 0) {
            // Dividir en chunks si hay más de 1000 actas, pero como es municipal no pasará.
            queryVotos = queryVotos.in('acta_id', idsActas);
        } else {
            queryVotos = queryVotos.eq('acta_id', '00000000-0000-0000-0000-000000000000');
        }

        const { data: votos } = await queryVotos;
        globalVotos = votos || [];
    }

    // --- LÓGICA CASCADA (Poblar selects dinámicos) ---
    const centroSelect = document.getElementById('filtro-centro');
    const jrvSelect = document.getElementById('filtro-jrv');

    if (filtroDistrito !== 'GENERAL') {
        centroSelect.style.display = 'block';
        // Extraer centros únicos si el select solo tiene 'TODOS'
        if (centroSelect.options.length <= 1) {
            const centrosUnicos = [...new Set(globalActas.map(a => a.centro_votacion))].sort();
            centrosUnicos.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c; opt.innerText = c;
                centroSelect.appendChild(opt);
            });
        }
    }

    if (filtroCentro !== 'TODOS' && filtroDistrito !== 'GENERAL') {
        jrvSelect.style.display = 'block';
        // Extraer JRVs únicas para este centro si el select solo tiene 'TODOS'
        if (jrvSelect.options.length <= 1) {
            const actasCentro = globalActas.filter(a => a.centro_votacion === filtroCentro);
            const jrvsUnicas = [...new Set(actasCentro.map(a => a.jrv))].sort((a, b) => a - b);
            jrvsUnicas.forEach(j => {
                const opt = document.createElement('option');
                opt.value = j; opt.innerText = `JRV ${j}`;
                jrvSelect.appendChild(opt);
            });
        }
    }

    // --- FILTRADO DE DATOS PARA CÁLCULO ---
    let actasFiltradas = globalActas;

    if (filtroCentro !== 'TODOS') {
        actasFiltradas = actasFiltradas.filter(a => a.centro_votacion === filtroCentro);
    }
    if (filtroJrv !== 'TODOS') {
        actasFiltradas = actasFiltradas.filter(a => a.jrv.toString() === filtroJrv.toString());
    }

    const idsFiltrados = new Set(actasFiltradas.map(a => a.id));
    const votosFiltrados = globalVotos.filter(v => idsFiltrados.has(v.acta_id));

    // --- PROCESAMIENTO ESTADÍSTICO ---
    const totales = {};
    let totalVotos = 0;

    if (votosFiltrados) {
        votosFiltrados.forEach(v => {
            totales[v.partido_id] = (totales[v.partido_id] || 0) + v.cantidad;
            totalVotos += v.cantidad;
        });
    }

    const resultados = window.PARTIDOS.map(p => ({
        ...p, total: totales[p.id] || 0
    })).sort((a, b) => b.total - a.total);

    lastResultados = resultados;
    lastTotalVotos = totalVotos;
    lastActasCount = actasFiltradas ? actasFiltradas.length : 0;

    // Actualizar KPIs
    document.getElementById('kpi-votos').innerText = totalVotos.toLocaleString();
    document.getElementById('kpi-actas').innerText = (actasFiltradas ? actasFiltradas.length : 0).toLocaleString();

    const lider = resultados[0]?.total > 0 ? resultados[0] : null;
    if (lider) {
        document.getElementById('kpi-lider').innerText = lider.nombre;
        document.getElementById('kpi-lider').style.color = lider.color;
        document.getElementById('kpi-lider-nombre').innerText = lider.candidato_nombre || 'Candidato Preferido';

        if (lider.candidato_foto) {
            const foto = document.getElementById('kpi-lider-foto');
            foto.src = lider.candidato_foto;
            foto.style.display = 'block';
            foto.style.border = `3px solid ${lider.color}`;
        } else {
            document.getElementById('kpi-lider-foto').style.display = 'none';
        }
    } else {
        document.getElementById('kpi-lider').innerText = 'N/A';
        document.getElementById('kpi-lider').style.color = 'var(--text-muted)';
        document.getElementById('kpi-lider-nombre').innerText = '';
        document.getElementById('kpi-lider-foto').style.display = 'none';
    }

    // Actualizar Título
    let tituloGrafica = "Tendencia de Votación (General)";
    if (filtroDistrito !== 'GENERAL') {
        tituloGrafica = `Tendencia - Distrito ${filtroDistrito}`;
        if (filtroCentro !== 'TODOS') {
            tituloGrafica = `Tendencia - ${filtroCentro}`;
            if (filtroJrv !== 'TODOS') {
                tituloGrafica = `Tendencia - JRV ${filtroJrv} (${filtroCentro})`;
            }
        }
    }
    document.getElementById('titulo-grafica').innerText = tituloGrafica;

    // Actualizar UI
    actualizarGraficos(resultados, totalVotos);
    actualizarRanking(resultados);
    actualizarFeed(actasFiltradas);
}

function actualizarGraficos(datos, totalVotos) {
    // Top 5 para evitar desorden si hay muchos
    const topData = datos.slice(0, 5);

    // Bar Chart
    barChart.data.labels = topData.map(p => p.id);
    barChart.data.datasets[0].data = topData.map(p => p.total);
    barChart.data.datasets[0].backgroundColor = topData.map(p => p.color);
    barChart.update('active');

    // Pie Chart
    pieChart.data.labels = topData.map(p => p.id);
    pieChart.data.datasets[0].data = topData.map(p => p.total);
    pieChart.data.datasets[0].backgroundColor = topData.map(p => p.color);
    pieChart.update('active');
}

function actualizarRanking(datos) {
    const lista = document.getElementById('ranking-list');
    lista.innerHTML = datos.map((p, i) => `
        <div style="display:flex; justify-content:space-between; padding:12px 16px; background:rgba(255,255,255,0.03); border-radius:12px; border:1px solid var(--card-border); border-left: 4px solid ${p.color}; transition:var(--transition); align-items:center;">
            <div style="display:flex; align-items:center; gap:12px;">
                <span style="font-weight:800; font-size:1.1rem; color:var(--text-muted); width:24px;">${i + 1}</span>
                ${p.candidato_foto ? `<img src="${p.candidato_foto}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;border:2px solid ${p.color};">` : ''}
                <span style="font-weight:600; font-size:1.05rem; color:var(--text-main);">${p.nombre}</span>
            </div>
            <span style="font-size:1.3rem; font-weight:800; color:var(--text-main);">${p.total.toLocaleString()}</span>
        </div>
    `).join('');
}

function actualizarFeed(actas) {
    const feed = document.getElementById('live-feed');
    if (!actas || actas.length === 0) {
        feed.innerHTML = '<div class="text-center text-muted py-5">Esperando datos de las urnas...</div>';
        return;
    }

    feed.innerHTML = actas.map(a => {
        const timeStr = new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const statusBadge = a.es_modificada
            ? `<span style="font-size:0.7rem; font-weight:700; background:rgba(239, 68, 68, 0.15); color:#FCA5A5; padding:4px 8px; border-radius:12px; border: 1px solid rgba(239, 68, 68, 0.3);">ACTA CORREGIDA</span>`
            : `<span style="font-size:0.7rem; font-weight:700; background:rgba(16, 185, 129, 0.15); color:#6EE7B7; padding:4px 8px; border-radius:12px; border: 1px solid rgba(16, 185, 129, 0.3);">PROCESADA</span>`;

        return `
        <div class="feed-item">
            <img src="${a.usuarios?.foto_perfil || 'https://via.placeholder.com/48'}" class="feed-img">
            <div style="flex: 1;">
                <div style="display:flex; justify-content:space-between;">
                    <strong>JRV ${a.jrv}</strong>
                    <span class="feed-time">${timeStr}</span>
                </div>
                <div class="text-muted" style="font-size:0.85rem; margin: 4px 0;">
                    ${a.centro_votacion} <br> 
                    <small>Por: ${a.usuarios?.nombre_completo.split(' ')[0]}</small>
                </div>
                <div>${statusBadge}</div>
            </div>
        </div>
        `;
    }).join('');
}

// --- EXPORTACIÓN DE REPORTE PDF ---
window.exportarReportePDF = () => {
    const dSelect = document.getElementById('filtro-distrito');
    const cSelect = document.getElementById('filtro-centro');
    const jSelect = document.getElementById('filtro-jrv');
    
    const distrito = dSelect.options[dSelect.selectedIndex].text;
    const centro = cSelect.style.display !== 'none' ? cSelect.options[cSelect.selectedIndex].text : 'TODOS';
    const jrv = jSelect.style.display !== 'none' ? jSelect.options[jSelect.selectedIndex].text : 'TODOS';

    // Crear un contenedor temporal limpio para el PDF, ajustado para formato CARTA VERTICAL (Portrait)
    const reportDiv = document.createElement('div');
    reportDiv.style.padding = '30px';
    reportDiv.style.background = '#ffffff';
    reportDiv.style.color = '#1F2937';
    reportDiv.style.fontFamily = 'Inter, sans-serif';
    reportDiv.style.width = '790px'; // Ajuste exacto para Letter (8.5in) a 96dpi

    let tablaRows = lastResultados.map(r => {
        const porcentaje = lastTotalVotos > 0 ? ((r.total / lastTotalVotos) * 100).toFixed(2) : 0;
        return `
            <tr style="border-bottom: 1px solid #E5E5E5;">
                <td style="padding: 10px; display: flex; align-items: center; gap: 10px;">
                    <span style="display:inline-block; width:12px; height:12px; border-radius:50%; background-color:${r.color};"></span>
                    <strong>${r.nombre}</strong>
                </td>
                <td style="padding: 10px;">${r.candidato_nombre || '-'}</td>
                <td style="padding: 10px; font-weight: bold; text-align: right;">${r.total.toLocaleString()}</td>
                <td style="padding: 10px; text-align: right;">${porcentaje}%</td>
            </tr>
        `;
    }).join('');

    reportDiv.innerHTML = `
        <div style="border-bottom: 3px solid #00AEEF; padding-bottom: 10px; margin-bottom: 20px;">
            <h1 style="color: #00AEEF; margin: 0; font-size: 24px; text-transform: uppercase;">Reporte Oficial de Escrutinio</h1>
            <p style="margin: 5px 0 0 0; font-size: 13px; color: #6B7280;">Generado: ${new Date().toLocaleString()}</p>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: #FAFAFA; padding: 15px; border-radius: 8px; margin-bottom: 20px; font-size: 13px;">
            <div><strong>Distrito:</strong> ${distrito}</div>
            <div><strong>Total Votos Válidos:</strong> <span style="font-size:16px; font-weight:bold; color:#00AEEF;">${lastTotalVotos.toLocaleString()}</span></div>
            <div><strong>Centro de Votación:</strong> ${centro}</div>
            <div><strong>Actas Procesadas:</strong> ${lastActasCount.toLocaleString()} actas</div>
            <div><strong>JRV:</strong> ${jrv}</div>
        </div>

        <h2 style="font-size: 16px; margin-bottom: 10px;">Resultados por Partido Político</h2>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 13px;">
            <thead>
                <tr style="background: #00AEEF; color: white; text-align: left;">
                    <th style="padding: 10px; border-top-left-radius: 6px;">Partido</th>
                    <th style="padding: 10px;">Candidato</th>
                    <th style="padding: 10px; text-align: right;">Votos Totales</th>
                    <th style="padding: 10px; text-align: right; border-top-right-radius: 6px;">Porcentaje</th>
                </tr>
            </thead>
            <tbody>
                ${tablaRows}
            </tbody>
        </table>
    `;

    document.body.appendChild(reportDiv);

    const opt = {
      margin:       0.3,
      filename:     `Reporte_${distrito}_${centro}_${jrv}.pdf`.replace(/ /g, '_'),
      image:        { type: 'jpeg', quality: 1.0 },
      html2canvas:  { scale: 2, useCORS: true, background: '#ffffff' },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };

    const btn = document.querySelector('button[onclick="exportarReportePDF()"]');
    const originalText = btn.innerHTML;
    btn.innerHTML = 'Generando PDF...';
    btn.disabled = true;

    html2pdf().set(opt).from(reportDiv).save().then(() => {
        btn.innerHTML = originalText;
        btn.disabled = false;
        document.body.removeChild(reportDiv);
    });
};

function configurarGraficos() {
    barChart = new Chart(document.getElementById('mainChart'), {
        type: 'bar',
        data: { labels: [], datasets: [{ label: 'Votos', data: [], borderRadius: 6 }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            animation: { duration: 800, easing: 'easeOutQuart' },
            scales: { y: { beginAtZero: true } }
        }
    });

    pieChart = new Chart(document.getElementById('pieChart'), {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], borderWidth: 0 }] },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 12 } }
            },
            cutout: '60%',
            animation: { animateScale: true }
        }
    });
}

iniciarDashboard();
