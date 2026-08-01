-- 1. ELIMINAR TABLAS EXISTENTES SI ESTUVIERAN CORRUPTAS (Limpieza total)
DROP TABLE IF EXISTS public.votos;
DROP TABLE IF EXISTS public.actas;
DROP TABLE IF EXISTS public.usuarios;
DROP TABLE IF EXISTS public.partidos;

-- Habilitar extensión UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLA DE PARTIDOS POLÍTICOS (Opcional en la bd pero muy útil para validaciones)
CREATE TABLE public.partidos (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    color TEXT NOT NULL
);

-- Insertar los Partidos Políticos actuales de El Salvador
INSERT INTO public.partidos (id, nombre, color) VALUES
    ('NI', 'Nuevas Ideas', '#00C1DE'),
    ('ARENA', 'ARENA', '#005696'),
    ('FMLN', 'FMLN', '#E20613'),
    ('GANA', 'GANA', '#00A19A'),
    ('VAMOS', 'VAMOS', '#FCD116'),
    ('NT', 'Nuestro Tiempo', '#FF7000'),
    ('CD', 'Cambio Democrático', '#FFD700'),
    ('PDC', 'PDC', '#00843D'),
    ('PCN', 'PCN', '#004A99'),
    ('FS', 'Fuerza Solidaria', '#62259D');

-- 3. TABLA DE USUARIOS (Digitadores)
CREATE TABLE public.usuarios (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    nombre_completo TEXT NOT NULL,
    centro_asignado TEXT NOT NULL,
    municipio_asignado TEXT NOT NULL,
    departamento_asignado TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. TABLA DE ACTAS (Registro por cada JRV)
CREATE TABLE public.actas (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    usuario_id UUID REFERENCES public.usuarios(id) ON DELETE CASCADE,
    centro_votacion TEXT NOT NULL,
    jrv INTEGER UNIQUE NOT NULL,
    municipio TEXT NOT NULL,
    departamento TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. TABLA DE VOTOS (Resultados desglosados de cada acta)
CREATE TABLE public.votos (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    acta_id UUID REFERENCES public.actas(id) ON DELETE CASCADE,
    partido_id TEXT REFERENCES public.partidos(id) ON DELETE CASCADE,
    cantidad INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. DESACTIVAR LA SEGURIDAD DE FILAS (RLS) TEMPORALMENTE 
-- Para que el sistema funcione sin problemas desde el navegador sin configuraciones complejas de Auth
ALTER TABLE public.usuarios DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.actas DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.votos DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.partidos DISABLE ROW LEVEL SECURITY;

-- 7. CREAR POLÍTICAS PÚBLICAS (En caso de que RLS esté forzado)
-- Esto asegura que, pase lo que pase, tu app pueda leer y escribir libremente.
DROP POLICY IF EXISTS "Public Access" ON public.usuarios;
DROP POLICY IF EXISTS "Public Access" ON public.actas;
DROP POLICY IF EXISTS "Public Access" ON public.votos;
DROP POLICY IF EXISTS "Public Access" ON public.partidos;

CREATE POLICY "Public Access" ON public.usuarios FOR ALL USING (true);
CREATE POLICY "Public Access" ON public.actas FOR ALL USING (true);
CREATE POLICY "Public Access" ON public.votos FOR ALL USING (true);
CREATE POLICY "Public Access" ON public.partidos FOR ALL USING (true);
