window.addEventListener('DOMContentLoaded', async () => {
    // 1. Verificación
    const userStr = localStorage.getItem('user_sv');
    const { data: { session } } = await window.db.auth.getSession();
    
    if (!userStr || !session) { 
        localStorage.removeItem('user_sv');
        window.location.href = 'login.html'; 
        return; 
    }
    let userData = JSON.parse(userStr);

    // Bloqueo estricto para superadmin
    if (userData.es_superadmin) {
        window.location.href = 'superadmin.html';
        return;
    }

    // Refrescar datos del usuario desde BD para seguridad (ej: si fue revocado)
    const { data: realUser } = await window.db.from('usuarios').select('*').eq('id', userData.id).single();
    if (realUser) userData = realUser;

    if (userData.estado_aprobacion !== 'aprobado') {
        localStorage.removeItem('user_sv'); // <- Romper el bucle infinito
        await Swal.fire({
            icon: 'warning',
            title: 'Cuenta en Revisión',
            text: 'Tu cuenta aún no está aprobada o ha sido rechazada.',
            confirmButtonColor: '#3b82f6',
            background: '#ffffff',
            customClass: { popup: 'minimal-swal' }
        });
        window.location.href = 'login.html';
        return;
    }

    document.getElementById('admin-body').style.display = 'block';

    // 2. Llenar UI del Perfil
    document.getElementById('user-email').innerText = userData.nombre_completo.split(' ')[0]; // Primer nombre

    if (userData.foto_perfil) {
        const navFoto = document.getElementById('nav-foto');
        if (navFoto) { navFoto.src = userData.foto_perfil; navFoto.style.display = 'inline-block'; }

        const perfilFoto = document.getElementById('perfil-foto');
        if (perfilFoto) { perfilFoto.src = userData.foto_perfil; perfilFoto.style.display = 'inline-block'; }
    } else {
        const navFoto = document.getElementById('nav-foto');
        if (navFoto) navFoto.style.display = 'none';

        const perfilFoto = document.getElementById('perfil-foto');
        if (perfilFoto) perfilFoto.style.display = 'none';
    }

    document.getElementById('perfil-nombre').innerText = userData.nombre_completo;
    document.getElementById('perfil-dui').innerText = `DUI: ${userData.dui || 'N/A'}`;
    document.getElementById('perfil-centro').innerText = userData.centro_asignado;
    document.getElementById('perfil-distrito').innerText = userData.distrito_asignado;
    document.getElementById('perfil-jrv').innerText = userData.jrv;

    // 3. Cargar Partidos Dinámicos
    const { data: partidos } = await window.db.from('partidos').select('*').order('id');
    const container = document.getElementById('partidos-votos-container');

    if (partidos) {
        container.innerHTML = '';
        container.style.display = 'grid';
        container.style.gridTemplateColumns = 'repeat(auto-fit, minmax(180px, 1fr))';
        container.style.gap = '1rem';

        partidos.forEach(p => {
            container.innerHTML += `
                <div class="partido-card" style="border-top: 4px solid ${p.color};">
                    <img src="${p.candidato_foto || 'https://via.placeholder.com/60'}" style="width:60px; height:60px; border-radius:50%; margin-bottom:10px; object-fit:cover;">
                    <label>${p.nombre}</label>
                    <input type="number" class="voto-val" data-id="${p.id}" value="0" min="0" required>
                </div>
            `;
        });
    }

    // 4. Formulario Submit (Crear o Editar)
    document.getElementById('acta-form').onsubmit = async (e) => {
        e.preventDefault();

        const btn = document.getElementById('btn-submit');
        const editId = document.getElementById('edit-acta-id').value;
        const isEditing = editId !== '';

        btn.disabled = true;
        btn.innerText = "Procesando...";

        try {
            let actaIdToUse = null;

            if (!isEditing) {
                // FLUJO: CREAR NUEVA ACTA
                const { data: acta, error: errActa } = await window.db.from('actas').insert([{
                    usuario_id: userData.id,
                    centro_votacion: userData.centro_asignado,
                    jrv: userData.jrv,
                    municipio: userData.municipio_asignado,
                    departamento: userData.departamento_asignado,
                    distrito: userData.distrito_asignado,
                    es_modificada: false
                }]).select();

                if (errActa) throw errActa;
                actaIdToUse = acta[0].id;

                // Auditoría
                await window.db.from('auditorias').insert([{
                    usuario_id: userData.id,
                    accion: 'NUEVA_ACTA',
                    detalles: { acta_id: actaIdToUse, jrv: userData.jrv }
                }]);

            } else {
                // FLUJO: EDITAR ACTA EXISTENTE
                actaIdToUse = editId;
                const motivo = document.getElementById('acta-form').dataset.motivo;

                // Marcar como modificada y guardar motivo
                await window.db.from('actas').update({ es_modificada: true, motivo_modificacion: motivo }).eq('id', actaIdToUse);

                // Borrar votos anteriores para reinsertar
                await window.db.from('votos').delete().eq('acta_id', actaIdToUse);

                // Auditoría
                await window.db.from('auditorias').insert([{
                    usuario_id: userData.id,
                    accion: 'ACTA_MODIFICADA',
                    detalles: { acta_id: actaIdToUse, jrv: userData.jrv, motivo: motivo }
                }]);
            }

            // Insertar Votos Nuevos/Actualizados
            const inputs = document.querySelectorAll('.voto-val');
            const votos = Array.from(inputs).map(inp => ({
                acta_id: actaIdToUse,
                partido_id: inp.dataset.id,
                cantidad: parseInt(inp.value) || 0
            }));

            await window.db.from('votos').insert(votos);

            Swal.fire('¡Éxito!', isEditing ? "Acta modificada correctamente. Ya no podrás hacer más cambios." : "Acta transmitida al escrutinio.", 'success');

            // Si no estaba editando, ahora bloqueamos el form porque solo es 1 acta
            document.getElementById('edit-acta-id').value = '';
            document.getElementById('acta-form').dataset.motivo = '';
            btn.style.display = 'none'; // Ocultar el botón principal

            cargarMisRegistros(userData.id);

        } catch (err) {
            console.error(err);
            Swal.fire('Error', 'Hubo un problema. Probablemente la JRV ya está ocupada o hay mala red.', 'error');
            btn.disabled = false;
            btn.innerText = "Intentar Nuevamente";
        }
    };

    // 5. Cargar Mis Registros
    cargarMisRegistros(userData.id);
});

async function cargarMisRegistros(usuarioId) {
    const list = document.getElementById('user-actas-list');

    const { data: actas, error } = await window.db
        .from('actas')
        .select('*')
        .eq('usuario_id', usuarioId);

    if (error || !actas || actas.length === 0) {
        list.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Aún no has transmitido tu acta.</td></tr>`;
        return;
    }

    // Si ya tiene acta, bloquear form de creacion principal
    const btnSubmit = document.getElementById('btn-submit');

    list.innerHTML = actas.map(acta => {
        // Bloquear form si el acta es original o modificada
        if (acta && btnSubmit) {
            btnSubmit.style.display = 'none';
        }

        const date = new Date(acta.created_at);
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        // Botón editar: Solo se permite si no ha sido modificada antes
        const btnEdit = !acta.es_modificada
            ? `<button class="btn btn-outline" style="padding: 4px 10px; font-size: 0.8rem; border-color:var(--error); color:var(--error);" onclick="prepararEdicion('${acta.id}')">⚠️ Corregir Acta</button>`
            : `<span class="badge" style="background:#FEF2F2; color:#DC2626;">Modificada Definitiva</span>`;

        return `
            <tr>
                <td><strong>JRV ${acta.jrv}</strong></td>
                <td>${acta.centro_votacion}</td>
                <td>${timeStr}</td>
                <td><span style="color:var(--success)">✓ Transmitida</span></td>
                <td>${btnEdit}</td>
            </tr>
        `;
    }).join('');
}

window.prepararEdicion = async (actaId) => {
    // 1. Mostrar advertencia y pedir motivo ANTES de habilitar la edición
    const { value: motivo } = await Swal.fire({
        title: '⚠️ Atención: Corrección de Acta',
        html: `
            <div style="text-align: left;">
                <p style="margin-bottom:15px; font-size:0.95rem; color: #4b5563;">
                    Por ley, solo tienes <b>1 (una) oportunidad</b> para modificar los datos de esta acta.<br><br>
                    Cualquier cambio quedará permanentemente registrado en el sistema de auditoría.
                </p>
                <label style="font-weight:bold; display:block; margin-bottom:5px; font-size:0.9rem;">Motivo de la corrección (Obligatorio)</label>
                <textarea id="swal-motivo" class="form-control" style="width:100%; padding:10px; border-radius:8px; border:1px solid #ccc; font-family:inherit;" rows="3" placeholder="Ej: Inconsistencia en la sumatoria de votos del partido X..."></textarea>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Entiendo, Habilitar Edición',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#d33',
        preConfirm: () => {
            const val = Swal.getPopup().querySelector('#swal-motivo').value.trim();
            if (!val) { Swal.showValidationMessage('Debes ingresar un motivo obligatoriamente para auditar el cambio.'); }
            return val;
        }
    });

    if (!motivo) return; // Si el usuario cancela o cierra la alerta

    // 2. Cargar los votos de esta acta a los inputs
    const { data: votos } = await window.db.from('votos').select('partido_id, cantidad').eq('acta_id', actaId);

    if (votos) {
        votos.forEach(v => {
            const input = document.querySelector(`.voto-val[data-id="${v.partido_id}"]`);
            if (input) input.value = v.cantidad;
        });
    }

    // 3. Preparar el formulario para edición
    document.getElementById('edit-acta-id').value = actaId;
    document.getElementById('acta-form').dataset.motivo = motivo;

    const btn = document.getElementById('btn-submit');
    btn.style.display = 'block';
    btn.disabled = false; // <--- Habilitar el botón nuevamente
    btn.style.backgroundColor = 'var(--error)';
    btn.innerText = "⚠ Guardar Corrección Definitiva";

    window.scrollTo({ top: document.getElementById('card-acta').offsetTop, behavior: 'smooth' });
};

document.getElementById('btn-logout').addEventListener('click', async () => {
    await window.db.auth.signOut();
    localStorage.removeItem('user_sv');
    window.location.href = 'login.html';
});