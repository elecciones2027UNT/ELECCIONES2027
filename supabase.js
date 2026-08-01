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
    { id: 'NI', nombre: 'Nuevas Ideas', color: '#00C1DE' },
    { id: 'ARENA', nombre: 'ARENA', color: '#005696' },
    { id: 'FMLN', nombre: 'FMLN', color: '#E20613' },
    { id: 'GANA', nombre: 'GANA', color: '#00A19A' },
    { id: 'VAMOS', nombre: 'VAMOS', color: '#FCD116' },
    { id: 'NT', nombre: 'Nuestro Tiempo', color: '#FF7000' },
    { id: 'CD', nombre: 'Cambio Democrático', color: '#FFD700' },
    { id: 'PDC', nombre: 'PDC', color: '#00843D' },
    { id: 'PCN', nombre: 'PCN', color: '#004A99' },
    { id: 'FS', nombre: 'Fuerza Solidaria', color: '#62259D' }
];