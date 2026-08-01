-- 1. ELIMINAR TABLAS EXISTENTES SI ESTUVIERAN CORRUPTAS (Limpieza total)
DROP TABLE IF EXISTS public.auditorias;
DROP TABLE IF EXISTS public.votos;
DROP TABLE IF EXISTS public.actas;
DROP TABLE IF EXISTS public.usuarios;
DROP TABLE IF EXISTS public.partidos;

-- Habilitar extensión UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. TABLA DE PARTIDOS POLÍTICOS (Generalizado)
CREATE TABLE public.partidos (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    color TEXT NOT NULL,
    candidato_nombre TEXT,
    candidato_foto TEXT
);

-- Insertar Partidos Base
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

-- 3. TABLA DE USUARIOS (Digitadores - Registro Expandido)
CREATE TABLE public.usuarios (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    nombre_completo TEXT NOT NULL,
    telefono TEXT,
    dui TEXT,
    fecha_nacimiento DATE,
    centro_asignado TEXT NOT NULL,
    jrv INTEGER,
    distrito_asignado TEXT NOT NULL,
    municipio_asignado TEXT NOT NULL,
    departamento_asignado TEXT NOT NULL,
    foto_dui TEXT,
    foto_perfil TEXT,
    estado_aprobacion TEXT DEFAULT 'pendiente', -- 'pendiente', 'aprobado', 'rechazado'
    es_superadmin BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Hacer al menos un usuario superadmin por defecto para el sistema (cámbialo según necesites)
INSERT INTO public.usuarios (email, password, nombre_completo, centro_asignado, distrito_asignado, municipio_asignado, departamento_asignado, estado_aprobacion, es_superadmin) 
VALUES ('admin@elecciones.sv', 'admin123', 'Super Administrador', 'Sede Central', 'Santiago de María', 'Usulután Norte', 'Usulután', 'aprobado', true);

-- 4. TABLA DE ACTAS
CREATE TABLE public.actas (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    usuario_id UUID REFERENCES public.usuarios(id) ON DELETE CASCADE,
    centro_votacion TEXT NOT NULL,
    jrv INTEGER NOT NULL,
    municipio TEXT NOT NULL,
    departamento TEXT NOT NULL,
    distrito TEXT NOT NULL,
    es_modificada BOOLEAN DEFAULT false,
    motivo_modificacion TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(centro_votacion, jrv) -- ¡Regla de Oro! Una JRV no se puede repetir dentro de un mismo centro de votación.
);

-- 5. TABLA DE VOTOS
CREATE TABLE public.votos (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    acta_id UUID REFERENCES public.actas(id) ON DELETE CASCADE,
    partido_id TEXT REFERENCES public.partidos(id) ON DELETE CASCADE,
    cantidad INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. TABLA DE AUDITORIAS (Registro de Cambios)
CREATE TABLE public.auditorias (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    usuario_id UUID REFERENCES public.usuarios(id) ON DELETE CASCADE,
    accion TEXT NOT NULL, -- ej: 'ACTA_MODIFICADA', 'REGISTRO_NUEVO'
    detalles JSONB, -- Detalles específicos del cambio
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. DESACTIVAR LA SEGURIDAD DE FILAS (RLS) TEMPORALMENTE 
ALTER TABLE public.usuarios DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.actas DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.votos DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.partidos DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.auditorias DISABLE ROW LEVEL SECURITY;

-- Políticas Públicas
DROP POLICY IF EXISTS "Public Access" ON public.usuarios;
DROP POLICY IF EXISTS "Public Access" ON public.actas;
DROP POLICY IF EXISTS "Public Access" ON public.votos;
DROP POLICY IF EXISTS "Public Access" ON public.partidos;
DROP POLICY IF EXISTS "Public Access" ON public.auditorias;

CREATE POLICY "Public Access" ON public.usuarios FOR ALL USING (true);
CREATE POLICY "Public Access" ON public.actas FOR ALL USING (true);
CREATE POLICY "Public Access" ON public.votos FOR ALL USING (true);
CREATE POLICY "Public Access" ON public.partidos FOR ALL USING (true);
CREATE POLICY "Public Access" ON public.auditorias FOR ALL USING (true);

-- 8. CONFIGURACIÓN DE STORAGE (Almacenamiento de Fotos)
-- Insertar el bucket si no existe (Requiere habilitar extensión pg_crypto para id)
INSERT INTO storage.buckets (id, name, public) 
VALUES ('imagenes', 'imagenes', true)
ON CONFLICT (id) DO NOTHING;

-- Dar acceso público al bucket
DROP POLICY IF EXISTS "Public Access Storage" ON storage.objects;
CREATE POLICY "Public Access Storage" ON storage.objects FOR ALL USING (bucket_id = 'imagenes');
