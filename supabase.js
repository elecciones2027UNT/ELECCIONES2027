// supabase.js
// Usamos var para que no chille si se carga dos veces
var _supabaseUrl = 'https://ivnwommtapglwrjwnnpz.supabase.co'; 
var _supabaseKey = 'sb_publishable_xAGjh4fdZz6w9WxNPkMLMw_tninj1EV'; 

if (typeof supabase !== 'undefined') {
    window.db = supabase.createClient(_supabaseUrl, _supabaseKey);
    console.log("✅ Conexión de Supabase lista con URL corregida");
} else {
    console.error("❌ Error: La librería de Supabase no se cargó antes que este archivo.");
}

// Lista de partidos para usar en todo el sistema
window.PARTIDOS = [
    { id: 'NI', nombre: 'Nuevas Ideas', color: '#00C1DE', candidato_nombre: 'Candidato NI', candidato_foto: 'https://ui-avatars.com/api/?name=NI&background=00C1DE&color=fff&size=128' },
    { id: 'ARENA', nombre: 'ARENA', color: '#005696', candidato_nombre: 'Candidato ARENA', candidato_foto: 'https://ui-avatars.com/api/?name=AR&background=005696&color=fff&size=128' },
    { id: 'FMLN', nombre: 'FMLN', color: '#E20613', candidato_nombre: 'Candidato FMLN', candidato_foto: 'https://ui-avatars.com/api/?name=FM&background=E20613&color=fff&size=128' },
    { id: 'GANA', nombre: 'GANA', color: '#00A19A', candidato_nombre: 'Candidato GANA', candidato_foto: 'https://ui-avatars.com/api/?name=GA&background=00A19A&color=fff&size=128' },
    { id: 'VAMOS', nombre: 'VAMOS', color: '#FCD116', candidato_nombre: 'Candidato VAMOS', candidato_foto: 'https://ui-avatars.com/api/?name=VA&background=FCD116&color=fff&size=128' },
    { id: 'NT', nombre: 'Nuestro Tiempo', color: '#FF7000', candidato_nombre: 'Candidato NT', candidato_foto: 'https://ui-avatars.com/api/?name=NT&background=FF7000&color=fff&size=128' },
    { id: 'CD', nombre: 'Cambio Democrático', color: '#FFD700', candidato_nombre: 'Candidato CD', candidato_foto: 'https://ui-avatars.com/api/?name=CD&background=FFD700&color=fff&size=128' },
    { id: 'PDC', nombre: 'PDC', color: '#00843D', candidato_nombre: 'Candidato PDC', candidato_foto: 'https://ui-avatars.com/api/?name=PD&background=00843D&color=fff&size=128' },
    { id: 'PCN', nombre: 'PCN', color: '#004A99', candidato_nombre: 'Candidato PCN', candidato_foto: 'https://ui-avatars.com/api/?name=PC&background=004A99&color=fff&size=128' },
    { id: 'FS', nombre: 'Fuerza Solidaria', color: '#62259D', candidato_nombre: 'Candidato FS', candidato_foto: 'https://ui-avatars.com/api/?name=FS&background=62259D&color=fff&size=128' }
];