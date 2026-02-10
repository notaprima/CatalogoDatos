// Tipos para el catálogo de datos

// Tipos de tabla disponibles
export type TipoTabla = 'DataMart' | 'Dimensión' | 'Hechos' | 'Maestra' | 'Staging' | 'Todos' | '';

export const TIPOS_TABLA: TipoTabla[] = ['DataMart', 'Dimensión', 'Hechos', 'Maestra', 'Staging', 'Todos'];

// Áreas de negocio disponibles
export type AreaNegocio = 'Biometano' | 'Distribuidora' | 'Green' | 'Grupo' | 'Todos' | '';

export const AREAS_NEGOCIO: AreaNegocio[] = ['Biometano', 'Distribuidora', 'Green', 'Grupo', 'Todos'];

export interface Tabla {
  id?: number;
  nombre: string;
  esquema: string;
  descripcion: string;
  explicacion: string;
  categoria?: string;
  tipoTabla?: TipoTabla;
  areaNegocio?: AreaNegocio;
  datosSensibles?: boolean;
  datosEjemplo?: string;
  fechaCreacion?: Date;
  fechaActualizacion?: Date;
}

export interface Columna {
  id?: number;
  tablaId: number;
  nombre: string;
  tipoDato: string;
  descripcion: string;
  procesado: string;
  origenInformacion: string;
  tablaOrigen?: string;
  columnaOrigen?: string;
  esNullable: boolean;
  esPrimaryKey: boolean;
  usoHabitual: boolean;
  fechaCreacion?: Date;
  fechaActualizacion?: Date;
}

export interface FiltrosBusqueda {
  busqueda: string;
  esquema?: string;
  categoria?: string;
  tipoTabla?: TipoTabla;
}

// Tipo para relaciones entre columnas
export interface RelacionColumna {
  id?: number;
  columnaOrigenId: number;
  columnaDestinoId: number;
  tipoRelacion: 'FK' | 'LOOKUP' | 'REFERENCIA';
  descripcion?: string;
  fechaCreacion?: Date;
}

// Tipo para columnas similares (resultado de búsqueda)
export interface ColumnaSimilar {
  id: number;
  nombre: string;
  tipoDato: string;
  tablaId: number;
  tablaNombre: string;
  tablaEsquema: string;
  tipoTabla?: string;
  esRelacion: boolean;
  relacionId?: number;
  tipoRelacion?: string;
}
