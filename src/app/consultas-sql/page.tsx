'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { 
  Send, 
  Loader2, 
  Database, 
  Save, 
  History, 
  Download, 
  ArrowUpDown, 
  ChevronLeft,
  X,
  Play,
  AlertCircle,
  Search,
  Maximize2,
  Minimize2,
  Heart
} from 'lucide-react';

interface Mensaje {
  rol: 'usuario' | 'asistente';
  contenido: string;
  timestamp: string;
  sqlGenerado?: string;
}

interface ConsultaGuardada {
  ID: number;
  Nombre: string;
  Descripcion: string;
  ConsultaSQL: string;
  FechaCreacion: string;
  EmailUsuario?: string;
  CodigoUnico?: string;
  TotalLikes?: number;
  UsuarioLike?: boolean;
}

interface ResultadoSQL {
  columnas: string[];
  filas: any[];
  totalFilas: number;
}

export default function ConsultasSQLPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [inputMensaje, setInputMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  
  const [sqlActual, setSqlActual] = useState('');
  const [resultadoSQL, setResultadoSQL] = useState<ResultadoSQL | null>(null);
  const [errorSQL, setErrorSQL] = useState('');
  
  const [consultasGuardadas, setConsultasGuardadas] = useState<ConsultaGuardada[]>([]);
  const [mostrarGuardadas, setMostrarGuardadas] = useState(false);
  const [cargandoConsultas, setCargandoConsultas] = useState(false);
  
  const [mostrarModalGuardar, setMostrarModalGuardar] = useState(false);
  const [nombreConsulta, setNombreConsulta] = useState('');
  const [guardando, setGuardando] = useState(false);
  
  const [mostrarBuscador, setMostrarBuscador] = useState(false);
  const [terminoBusqueda, setTerminoBusqueda] = useState('');
  const [resultadosBusqueda, setResultadosBusqueda] = useState<ConsultaGuardada[]>([]);
  const [buscando, setBuscando] = useState(false);
  
  const [panelResultadosExpandido, setPanelResultadosExpandido] = useState(false);
  
  const [ordenColumna, setOrdenColumna] = useState<string | null>(null);
  const [direccionOrden, setDireccionOrden] = useState<'asc' | 'desc'>('asc');
  
  const mensajesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    scrollToBottom();
  }, [mensajes]);

  const scrollToBottom = () => {
    mensajesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const cargarConsultasGuardadas = async () => {
    setCargandoConsultas(true);
    try {
      const response = await fetch('/api/consultas-guardadas');
      if (response.ok) {
        const data = await response.json();
        setConsultasGuardadas(data);
      }
    } catch (error) {
      console.error('Error cargando consultas guardadas:', error);
    } finally {
      setCargandoConsultas(false);
    }
  };

  const buscarConsultas = async (termino: string) => {
    if (!termino.trim()) {
      setResultadosBusqueda([]);
      return;
    }

    setBuscando(true);
    try {
      const response = await fetch(`/api/consultas-guardadas?busqueda=${encodeURIComponent(termino)}`);
      if (response.ok) {
        const data = await response.json();
        setResultadosBusqueda(data);
      }
    } catch (error) {
      console.error('Error buscando consultas:', error);
    } finally {
      setBuscando(false);
    }
  };

  const darLike = async (consultaId: number) => {
    try {
      const response = await fetch('/api/consulta-like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consultaId })
      });

      if (response.ok) {
        const data = await response.json();
        
        // Actualizar el estado local de las consultas y reordenar por likes
        setConsultasGuardadas(prev => {
          const actualizadas = prev.map(c => c.ID === consultaId 
            ? { ...c, TotalLikes: data.totalLikes, UsuarioLike: data.usuarioLike }
            : c
          );
          
          // Ordenar por TotalLikes descendente, luego por fecha
          return actualizadas.sort((a, b) => {
            const likesA = a.TotalLikes || 0;
            const likesB = b.TotalLikes || 0;
            if (likesB !== likesA) {
              return likesB - likesA;
            }
            return new Date(b.FechaCreacion).getTime() - new Date(a.FechaCreacion).getTime();
          });
        });

        // Actualizar resultados de búsqueda si existen
        if (resultadosBusqueda.length > 0) {
          setResultadosBusqueda(prev => {
            const actualizados = prev.map(c => c.ID === consultaId 
              ? { ...c, TotalLikes: data.totalLikes, UsuarioLike: data.usuarioLike }
              : c
            );
            
            // Ordenar igual que las consultas guardadas
            return actualizados.sort((a, b) => {
              const likesA = a.TotalLikes || 0;
              const likesB = b.TotalLikes || 0;
              if (likesB !== likesA) {
                return likesB - likesA;
              }
              return new Date(b.FechaCreacion).getTime() - new Date(a.FechaCreacion).getTime();
            });
          });
        }
      }
    } catch (error) {
      console.error('Error dando like:', error);
    }
  };

  useEffect(() => {
    if (user) {
      cargarConsultasGuardadas();
    }
  }, [user]);

  const enviarMensaje = async () => {
    if (!inputMensaje.trim() || enviando) return;

    const nuevoMensaje: Mensaje = {
      rol: 'usuario',
      contenido: inputMensaje,
      timestamp: new Date().toLocaleTimeString('es-ES')
    };

    const mensajesActualizados = [...mensajes, nuevoMensaje];
    setMensajes(mensajesActualizados);
    setInputMensaje('');
    setEnviando(true);
    setErrorSQL('');
    setResultadoSQL(null);

    try {
      // Construir historial en formato correcto para la API
      const historialParaAPI = mensajesActualizados.map(msg => ({
        role: msg.rol === 'usuario' ? 'user' : 'assistant',
        content: msg.contenido
      }));

      const response = await fetch('/api/asistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pregunta: inputMensaje,
          historial: historialParaAPI
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const errorMsg = errorData?.details || errorData?.error || 'Error en la respuesta del asistente';
        throw new Error(errorMsg);
      }

      const data = await response.json();
      
      // Verificar si hay error en la respuesta
      if (data.error) {
        throw new Error(data.details || data.error);
      }
      
      // Usar el sqlGenerado que viene del API si existe, sino intentar extraer
      let sqlGenerado = data.sqlGenerado || '';
      
      // Si no vino del API, intentar extraerlo del texto (backward compatibility)
      if (!sqlGenerado) {
        // Intentar primero con ```sql
        let sqlMatch = data.respuesta.match(/```sql\s*\n([\s\S]*?)```/);
        if (sqlMatch) {
          sqlGenerado = sqlMatch[1].trim();
        } else {
          // Intentar con ``` sin especificar lenguaje
          sqlMatch = data.respuesta.match(/```\s*\n([\s\S]*?)```/);
          if (sqlMatch) {
            const codigo = sqlMatch[1].trim();
            // Verificar si parece SQL
            if (/SELECT|INSERT|UPDATE|DELETE|CREATE|WITH/i.test(codigo)) {
              sqlGenerado = codigo;
            }
          }
        }
      }

      console.log('📝 Respuesta del asistente:', data.respuesta);
      console.log('🔍 SQL del API:', data.sqlGenerado);
      console.log('🔍 SQL final detectado:', sqlGenerado || 'No se detectó SQL');

      // Procesar el contenido de la respuesta
      let contenidoConSQL = data.respuesta;
      
      // Remover TODAS las líneas que empiecen con SQL: (para no duplicar ni mostrar en texto plano)
      contenidoConSQL = contenidoConSQL.replace(/^SQL:.+$/gm, '').trim();
      contenidoConSQL = contenidoConSQL.replace(/\n{3,}/g, '\n\n'); // Limpiar múltiples saltos de línea
      
      // Si ya tiene un bloque ```sql, no hacer nada más
      const yaTieneBloqueSql = /```sql[\s\S]*?```/.test(contenidoConSQL);
      
      // Si hay SQL generado y NO tiene bloque, agregarlo
      if (sqlGenerado && !yaTieneBloqueSql) {
        contenidoConSQL += `\n\n\`\`\`sql\n${sqlGenerado}\n\`\`\``;
        setSqlActual(sqlGenerado);
        console.log('✅ SQL agregado al contenido del mensaje');
      } else if (sqlGenerado) {
        setSqlActual(sqlGenerado);
        console.log('✅ SQL ya estaba en el contenido');
      }

      const respuestaMensaje: Mensaje = {
        rol: 'asistente',
        contenido: contenidoConSQL,
        timestamp: new Date().toLocaleTimeString('es-ES'),
        sqlGenerado: sqlGenerado
      };

      setMensajes(prev => [...prev, respuestaMensaje]);

    } catch (error) {
      console.error('Error enviando mensaje:', error);
      
      let mensajeError = 'Lo siento, hubo un error al procesar tu solicitud. Por favor, intenta de nuevo.';
      
      // Intentar extraer el mensaje de error del servidor
      if (error && typeof error === 'object') {
        const err = error as any;
        if (err.message) {
          mensajeError = `Error: ${err.message}`;
        }
      }
      
      const errorMensaje: Mensaje = {
        rol: 'asistente',
        contenido: mensajeError,
        timestamp: new Date().toLocaleTimeString('es-ES')
      };
      setMensajes(prev => [...prev, errorMensaje]);
    } finally {
      setEnviando(false);
    }
  };

  const limpiarChat = () => {
    if (mensajes.length === 0) return;
    
    if (confirm('¿Estás seguro de que quieres limpiar el historial del chat?')) {
      setMensajes([]);
      setSqlActual('');
      setResultadoSQL(null);
      setErrorSQL('');
    }
  };

  const ejecutarSQL = async (sql?: string) => {
    const consultaAEjecutar = sql || sqlActual;
    
    if (!consultaAEjecutar.trim()) {
      setErrorSQL('No hay ninguna consulta SQL para ejecutar');
      return;
    }

    setEjecutando(true);
    setErrorSQL('');
    setResultadoSQL(null);

    try {
      const response = await fetch('/api/ejecutar-sql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: consultaAEjecutar })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error ejecutando la consulta');
      }

      setResultadoSQL(data);
      setSqlActual(consultaAEjecutar);

    } catch (error: any) {
      console.error('Error ejecutando SQL:', error);
      setErrorSQL(error.message || 'Error ejecutando la consulta SQL');
    } finally {
      setEjecutando(false);
    }
  };

  const guardarConsulta = async () => {
    if (!nombreConsulta.trim() || !sqlActual.trim()) {
      alert('Por favor ingresa un nombre para la consulta');
      return;
    }

    setGuardando(true);

    try {
      // Pedir descripción a la IA
      const responseIA = await fetch('/api/asistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pregunta: `Genera una descripción breve (máximo 100 caracteres) de lo que hace esta consulta SQL: ${sqlActual}`,
          historial: []
        })
      });

      const dataIA = await responseIA.json();
      const descripcion = dataIA.respuesta.substring(0, 200);

      // Guardar consulta
      const response = await fetch('/api/consultas-guardadas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombreConsulta,
          descripcion: descripcion,
          consultaSQL: sqlActual
        })
      });

      if (!response.ok) {
        throw new Error('Error guardando la consulta');
      }

      alert('Consulta guardada exitosamente');
      setMostrarModalGuardar(false);
      setNombreConsulta('');
      cargarConsultasGuardadas();

    } catch (error) {
      console.error('Error guardando consulta:', error);
      alert('Error guardando la consulta');
    } finally {
      setGuardando(false);
    }
  };

  const cargarConsultaGuardada = async (consulta: ConsultaGuardada) => {
    setSqlActual(consulta.ConsultaSQL);
    setMostrarGuardadas(false);
    
    // Agregar mensaje al chat indicando que se cargó una consulta guardada
    const mensaje: Mensaje = {
      rol: 'asistente',
      contenido: `He cargado tu consulta guardada: **${consulta.Nombre}**\n\n${consulta.Descripcion}\n\n\`\`\`sql\n${consulta.ConsultaSQL}\n\`\`\`\n\n¿Quieres ejecutarla?`,
      timestamp: new Date().toLocaleTimeString('es-ES'),
      sqlGenerado: consulta.ConsultaSQL
    };
    
    setMensajes(prev => [...prev, mensaje]);
  };

  const eliminarConsultaGuardada = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar esta consulta guardada?')) {
      return;
    }

    try {
      const response = await fetch(`/api/consultas-guardadas?id=${id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Error eliminando la consulta');
      }

      cargarConsultasGuardadas();
    } catch (error) {
      console.error('Error eliminando consulta:', error);
      alert('Error eliminando la consulta');
    }
  };

  const ordenarResultados = (columna: string) => {
    if (!resultadoSQL) return;

    const nuevaDireccion = ordenColumna === columna && direccionOrden === 'asc' ? 'desc' : 'asc';
    setOrdenColumna(columna);
    setDireccionOrden(nuevaDireccion);

    const filasOrdenadas = [...resultadoSQL.filas].sort((a, b) => {
      const valorA = a[columna];
      const valorB = b[columna];

      if (valorA === null || valorA === undefined) return 1;
      if (valorB === null || valorB === undefined) return -1;

      if (typeof valorA === 'number' && typeof valorB === 'number') {
        return nuevaDireccion === 'asc' ? valorA - valorB : valorB - valorA;
      }

      const strA = String(valorA).toLowerCase();
      const strB = String(valorB).toLowerCase();
      
      if (nuevaDireccion === 'asc') {
        return strA.localeCompare(strB);
      } else {
        return strB.localeCompare(strA);
      }
    });

    setResultadoSQL({
      ...resultadoSQL,
      filas: filasOrdenadas
    });
  };

  const exportarAExcel = () => {
    if (!resultadoSQL) return;

    // Crear workbook y worksheet
    const wb = XLSX.utils.book_new();
    
    // Convertir los datos a formato de array de arrays
    const wsData = [
      resultadoSQL.columnas, // Encabezados
      ...resultadoSQL.filas.map(fila => 
        resultadoSQL.columnas.map(col => {
          const valor = fila[col];
          return valor === null || valor === undefined ? '' : valor;
        })
      )
    ];
    
    // Crear worksheet desde los datos
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    
    // Aplicar estilos a los encabezados (ancho automático)
    const colWidths = resultadoSQL.columnas.map(col => {
      const maxLength = Math.max(
        col.length,
        ...resultadoSQL.filas.map(fila => {
          const valor = fila[col];
          return String(valor === null || valor === undefined ? '' : valor).length;
        })
      );
      return { wch: Math.min(maxLength + 2, 50) }; // Max 50 caracteres de ancho
    });
    ws['!cols'] = colWidths;
    
    // Agregar worksheet al workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Resultados');
    
    // Generar archivo Excel y descargarlo
    XLSX.writeFile(wb, `consulta_${new Date().getTime()}.xlsx`);
  };

  const copiarCodigo = (codigo: string) => {
    navigator.clipboard.writeText(codigo);
  };

  const formatearNumero = (valor: any): string => {
    // Si no es un número, devolver el valor original como string
    if (valor === null || valor === undefined) return '';
    
    const num = Number(valor);
    if (isNaN(num)) return String(valor);
    
    // Formatear con 2 decimales, punto para miles y coma para decimales (formato europeo)
    return num.toLocaleString('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  const esColumnaAgregada = (nombreColumna: string, sqlQuery: string): boolean => {
    // Detectar si la columna es resultado de una función de agregación
    const columnaSinEspacios = nombreColumna.trim();
    
    // Patrones comunes de columnas agregadas
    const patronesAgregacion = [
      /^(sum|total|suma)_/i,
      /^(count|contador|cantidad)_/i,
      /^(avg|promedio|media)_/i,
      /^(min|minimo|mínimo)_/i,
      /^(max|maximo|máximo)_/i,
      /_(sum|total|suma)$/i,
      /_(count|cantidad)$/i,
      /_(avg|promedio)$/i,
      /_(min|minimo)$/i,
      /_(max|maximo)$/i,
      /^Total/i,
      /^Sum/i,
      /^Count/i,
      /^Avg/i,
      /^Promedio/i
    ];
    
    // Verificar si el nombre de columna contiene indicadores de agregación
    if (patronesAgregacion.some(patron => patron.test(columnaSinEspacios))) {
      return true;
    }
    
    // Buscar en el SQL si esta columna aparece con funciones de agregación
    const sqlUpper = sqlQuery.toUpperCase();
    const columnaUpper = columnaSinEspacios.toUpperCase();
    const funcionesAgregacion = ['SUM(', 'COUNT(', 'AVG(', 'MIN(', 'MAX('];
    
    // Verificar si aparece como alias de una función de agregación
    for (const funcion of funcionesAgregacion) {
      const regex = new RegExp(`${funcion}[^)]+\)\s+AS\s+\[?${columnaUpper.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\]?`, 'i');
      if (regex.test(sqlQuery)) {
        return true;
      }
    }
    
    return false;
  };

  const formatearContenido = (contenido: string, sqlGenerado?: string) => {
    // Log para debugging
    console.log('🎨 Formateando contenido:', contenido.substring(0, 100) + '...');
    
    // Regex más flexible para detectar bloques de código
    const partes = contenido.split(/(```sql[\s\S]*?```|```[\s\S]*?```|\*\*[^\*]+?\*\*)/g);
    
    console.log('📦 Partes detectadas:', partes.length);
    partes.forEach((p, i) => {
      if (p.includes('```')) {
        console.log(`  Parte ${i}: Bloque de código detectado`);
      }
    });
    
    return partes.map((parte, idx) => {
      // Detectar bloques ```sql (con espacios en blanco opcionales)
      if (parte.startsWith('```sql')) {
        const codigo = parte.replace(/```sql[\s\n]*/, '').replace(/[\s\n]*```$/, '').trim();
        console.log('✅ Renderizando bloque SQL:', codigo.substring(0, 50) + '...');
        return (
          <div key={idx} className="my-4 bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl shadow-lg border border-gray-700 overflow-hidden">
            <div className="bg-gradient-to-r from-green-600 to-emerald-600 px-4 py-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
                SQL Query
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => copiarCodigo(codigo)}
                  className="text-xs bg-white/20 hover:bg-white/30 text-white px-3 py-1 rounded transition-colors flex items-center"
                  title="Copiar código"
                >
                  <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copiar
                </button>
                <button
                  onClick={() => ejecutarSQL(codigo)}
                  disabled={ejecutando}
                  className="text-xs bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded transition-colors flex items-center disabled:opacity-50"
                  title="Ejecutar consulta"
                >
                  <Play className="w-3 h-3 mr-1" />
                  Ejecutar
                </button>
              </div>
            </div>
            <div className="p-4 overflow-x-auto">
              <pre className="text-sm text-green-400 font-mono leading-relaxed">{codigo}</pre>
            </div>
          </div>
        );
      } 
      
      // Detectar bloques ``` genéricos que podrían ser SQL
      else if (parte.startsWith('```')) {
        const codigo = parte.replace(/```[\s\n]*/, '').replace(/[\s\n]*```$/, '').trim();
        const esSQL = /SELECT|INSERT|UPDATE|DELETE|CREATE|WITH|FROM|WHERE/i.test(codigo);
        
        if (esSQL) {
          console.log('✅ Renderizando bloque SQL (genérico):', codigo.substring(0, 50) + '...');
          return (
            <div key={idx} className="my-4 bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl shadow-lg border border-gray-700 overflow-hidden">
              <div className="bg-gradient-to-r from-green-600 to-emerald-600 px-4 py-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center">
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                  SQL Query
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => copiarCodigo(codigo)}
                    className="text-xs bg-white/20 hover:bg-white/30 text-white px-3 py-1 rounded transition-colors flex items-center"
                    title="Copiar código"
                  >
                    <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    Copiar
                  </button>
                  <button
                    onClick={() => ejecutarSQL(codigo)}
                    disabled={ejecutando}
                    className="text-xs bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded transition-colors flex items-center disabled:opacity-50"
                    title="Ejecutar consulta"
                  >
                    <Play className="w-3 h-3 mr-1" />
                    Ejecutar
                  </button>
                </div>
              </div>
              <div className="p-4 overflow-x-auto">
                <pre className="text-sm text-green-400 font-mono leading-relaxed">{codigo}</pre>
              </div>
            </div>
          );
        } else {
          // Código no-SQL
          return (
            <div key={idx} className="my-3 bg-gray-900 rounded-lg p-4 overflow-x-auto border border-gray-700">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-400">Código</span>
                <button
                  onClick={() => copiarCodigo(codigo)}
                  className="text-xs text-gray-400 hover:text-white transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              </div>
              <pre className="text-sm text-gray-300 font-mono">{codigo}</pre>
            </div>
          );
        }
      } 
      
      // Detectar texto en negrita
      else if (parte.startsWith('**') && parte.endsWith('**')) {
        const texto = parte.replace(/\*\*/g, '');
        return <strong key={idx} className="font-semibold text-blue-600">{texto}</strong>;
      }
      
      // Texto normal
      return <span key={idx}>{parte}</span>;
    });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-10">
        <div className="max-w-full mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/')}
                className="flex items-center text-gray-600 hover:text-gray-900 transition-colors"
              >
                <ChevronLeft className="w-5 h-5 mr-1" />
                Volver al catálogo
              </button>
              <div className="h-6 w-px bg-gray-300"></div>
              <div className="flex items-center space-x-3">
                <Database className="w-6 h-6 text-blue-600" />
                <h1 className="text-2xl font-bold text-gray-800">
                  Consultas SQL con Asistente IA
                </h1>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => {
                  setMostrarBuscador(!mostrarBuscador);
                  setMostrarGuardadas(false);
                }}
                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Search className="w-4 h-4 mr-2" />
                Buscar Consultas
              </button>
              <button
                onClick={() => {
                  setMostrarGuardadas(!mostrarGuardadas);
                  setMostrarBuscador(false);
                }}
                className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
              >
                <History className="w-4 h-4 mr-2" />
                Consultas guardadas
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-full mx-auto p-6">
        <div className={`grid gap-6 transition-all duration-300 ${panelResultadosExpandido ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
          {/* Panel de Chat */}
          <div className={`bg-white rounded-xl shadow-lg border border-gray-200 flex flex-col ${panelResultadosExpandido ? 'hidden' : ''}`} style={{ height: 'calc(100vh - 180px)' }}>
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4 rounded-t-xl">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Chat con Asistente</h2>
                  <p className="text-sm text-blue-100 mt-1">
                    Pregunta sobre tus datos y genera consultas SQL
                  </p>
                </div>
                {mensajes.length > 0 && (
                  <button
                    onClick={limpiarChat}
                    className="flex items-center px-3 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors text-sm"
                    title="Limpiar conversación"
                  >
                    <X className="w-4 h-4 mr-1" />
                    Limpiar
                  </button>
                )}
              </div>
            </div>

            <div 
              ref={chatContainerRef}
              className="flex-1 overflow-y-auto p-4 space-y-4"
            >
              {mensajes.length === 0 && (
                <div className="text-center text-gray-500 mt-8">
                  <Database className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p className="text-lg font-medium">¡Hola! Soy tu asistente SQL</p>
                  <p className="text-sm mt-2">
                    Pregúntame sobre tus datos y te ayudaré a generar consultas SQL
                  </p>
                </div>
              )}
              
              {mensajes.map((mensaje, idx) => (
                <div
                  key={idx}
                  className={`flex ${mensaje.rol === 'usuario' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg p-4 ${
                      mensaje.rol === 'usuario'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-50 text-gray-800 border border-gray-200'
                    }`}
                  >
                    <div className="text-sm whitespace-pre-wrap">
                      {formatearContenido(mensaje.contenido, mensaje.sqlGenerado)}
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className={`text-xs ${mensaje.rol === 'usuario' ? 'text-blue-200' : 'text-gray-500'}`}>
                        {mensaje.timestamp}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              
              {enviando && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-lg p-4">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                  </div>
                </div>
              )}
              
              <div ref={mensajesEndRef} />
            </div>

            <div className="border-t border-gray-200 p-4">
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={inputMensaje}
                  onChange={(e) => setInputMensaje(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && enviarMensaje()}
                  placeholder="Escribe tu pregunta sobre los datos..."
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={enviando}
                />
                <button
                  onClick={enviarMensaje}
                  disabled={enviando || !inputMensaje.trim()}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center"
                >
                  {enviando ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Panel de Resultados */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 flex flex-col" style={{ height: 'calc(100vh - 180px)' }}>
            <div className="bg-gradient-to-r from-green-600 to-teal-600 text-white p-4 rounded-t-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div>
                    <h2 className="text-lg font-semibold">Resultados SQL</h2>
                    <p className="text-sm text-green-100 mt-1">
                      Ejecuta consultas y visualiza los resultados
                    </p>
                  </div>
                  {(resultadoSQL || sqlActual) && (
                    <button
                      onClick={() => setPanelResultadosExpandido(!panelResultadosExpandido)}
                      className="px-3 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors flex items-center text-sm"
                      title={panelResultadosExpandido ? 'Vista normal' : 'Expandir panel'}
                    >
                      {panelResultadosExpandido ? (
                        <>
                          <Minimize2 className="w-4 h-4 mr-1" />
                          Normal
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-4 h-4 mr-1" />
                          Expandir
                        </>
                      )}
                    </button>
                  )}
                </div>
                {sqlActual && (
                  <div className="flex space-x-2">
                    <button
                      onClick={() => setMostrarModalGuardar(true)}
                      className="px-3 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors flex items-center text-sm"
                    >
                      <Save className="w-4 h-4 mr-1" />
                      Guardar
                    </button>
                    <button
                      onClick={() => ejecutarSQL()}
                      disabled={ejecutando}
                      className="px-3 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors flex items-center text-sm disabled:opacity-50"
                    >
                      {ejecutando ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4 mr-1" />
                      )}
                      Ejecutar
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {!resultadoSQL && !errorSQL && !sqlActual && (
                <div className="text-center text-gray-500 mt-8">
                  <Database className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p className="text-lg font-medium">Sin consultas ejecutadas</p>
                  <p className="text-sm mt-2">
                    Los resultados aparecerán aquí cuando ejecutes una consulta
                  </p>
                </div>
              )}

              {sqlActual && !resultadoSQL && !errorSQL && (
                <div className="space-y-3">
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">Consulta SQL:</h3>
                    <pre className="text-sm text-gray-800 font-mono whitespace-pre-wrap bg-white p-3 rounded border border-gray-200">
                      {sqlActual}
                    </pre>
                  </div>
                  <div className="text-center">
                    <button
                      onClick={() => ejecutarSQL()}
                      disabled={ejecutando}
                      className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 transition-colors flex items-center mx-auto"
                    >
                      {ejecutando ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Ejecutando...
                        </>
                      ) : (
                        <>
                          <Play className="w-5 h-5 mr-2" />
                          Ejecutar consulta
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {errorSQL && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start space-x-3">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-red-800">Error en la consulta</h3>
                    <p className="text-sm text-red-700 mt-1">{errorSQL}</p>
                  </div>
                </div>
              )}

              {resultadoSQL && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-gray-700">
                      {resultadoSQL.totalFilas} resultado{resultadoSQL.totalFilas !== 1 ? 's' : ''}
                    </span>
                    <button
                      onClick={exportarAExcel}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center text-sm"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Exportar a Excel
                    </button>
                  </div>

                  <div className="overflow-x-auto border border-gray-200 rounded-lg" style={{
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#cbd5e0 #f7fafc'
                  }}>
                    <style jsx>{`
                      div::-webkit-scrollbar {
                        height: 12px;
                      }
                      div::-webkit-scrollbar-track {
                        background: #f7fafc;
                        border-radius: 6px;
                      }
                      div::-webkit-scrollbar-thumb {
                        background: #cbd5e0;
                        border-radius: 6px;
                      }
                      div::-webkit-scrollbar-thumb:hover {
                        background: #a0aec0;
                      }
                    `}</style>
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100 border-b border-gray-200">
                        <tr>
                          {resultadoSQL.columnas.map((col) => (
                            <th
                              key={col}
                              className="px-4 py-3 text-left font-semibold text-gray-700 cursor-pointer hover:bg-gray-200 transition-colors"
                              onClick={() => ordenarResultados(col)}
                            >
                              <div className="flex items-center space-x-2">
                                <span>{col}</span>
                                <ArrowUpDown className="w-4 h-4 text-gray-400" />
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {resultadoSQL.filas.map((fila, idx) => (
                          <tr
                            key={idx}
                            className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                          >
                            {resultadoSQL.columnas.map((col) => {
                              const valor = fila[col];
                              
                              // Verificar si es NULL
                              if (valor === null || valor === undefined) {
                                return (
                                  <td key={col} className="px-4 py-3 text-gray-800">
                                    <span className="text-gray-400 italic">NULL</span>
                                  </td>
                                );
                              }
                              
                              // Intentar convertir a número
                              const num = Number(valor);
                              const esNumero = !isNaN(num) && typeof valor !== 'boolean';
                              const esAgregada = esColumnaAgregada(col, sqlActual);
                              
                              // Solo formatear si es número Y columna agregada
                              const debeFormatear = esNumero && esAgregada;
                              
                              return (
                                <td 
                                  key={col} 
                                  className={`px-4 py-3 ${
                                    debeFormatear ? 'text-right text-blue-700 font-mono font-semibold' : 'text-gray-800'
                                  }`}
                                >
                                  {debeFormatear ? formatearNumero(valor) : String(valor)}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Guardar Consulta */}
      {mostrarModalGuardar && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4 rounded-t-xl flex items-center justify-between">
              <h3 className="text-lg font-semibold">Guardar Consulta</h3>
              <button
                onClick={() => setMostrarModalGuardar(false)}
                className="text-white hover:bg-white/20 rounded p-1 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nombre de la consulta:
              </label>
              <input
                type="text"
                value={nombreConsulta}
                onChange={(e) => setNombreConsulta(e.target.value)}
                placeholder="Ej: Ventas por región"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                maxLength={100}
              />
              <p className="text-xs text-gray-500 mt-2">
                La descripción se generará automáticamente con IA
              </p>
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  onClick={() => setMostrarModalGuardar(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={guardarConsulta}
                  disabled={guardando || !nombreConsulta.trim()}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-gray-300 transition-colors flex items-center"
                >
                  {guardando ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Guardar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Panel Lateral Consultas Guardadas */}
      {mostrarGuardadas && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-end z-50">
          <div className="bg-white h-full w-full max-w-md shadow-2xl flex flex-col">
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Consultas Guardadas</h3>
              <button
                onClick={() => setMostrarGuardadas(false)}
                className="text-white hover:bg-white/20 rounded p-1 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {cargandoConsultas ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
                </div>
              ) : consultasGuardadas.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  <History className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p className="font-medium">No hay consultas guardadas</p>
                  <p className="text-sm mt-2">
                    Guarda tus consultas para reutilizarlas más tarde
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {consultasGuardadas.map((consulta) => (
                    <div
                      key={consulta.ID}
                      className="bg-gray-50 border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-semibold text-gray-800">{consulta.Nombre}</h4>
                          {consulta.CodigoUnico && (
                            <span className="inline-block mt-1 px-2 py-0.5 bg-purple-100 text-purple-700 text-xs font-mono rounded">
                              {consulta.CodigoUnico}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => eliminarConsultaGuardada(consulta.ID)}
                          className="text-red-500 hover:text-red-700 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{consulta.Descripcion}</p>
                      {consulta.EmailUsuario && (
                        <p className="text-xs text-gray-500 mb-2">Por: {consulta.EmailUsuario}</p>
                      )}
                      
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <div className="flex items-center space-x-3">
                          <span>{new Date(consulta.FechaCreacion).toLocaleDateString('es-ES')}</span>
                          <button
                            onClick={() => darLike(consulta.ID)}
                            className={`flex items-center space-x-1 transition-colors ${
                              consulta.UsuarioLike 
                                ? 'text-red-500 hover:text-red-600' 
                                : 'text-gray-400 hover:text-red-500'
                            }`}
                            title={consulta.UsuarioLike ? 'Quitar like' : 'Dar like'}
                          >
                            <Heart 
                              className="w-4 h-4" 
                              fill={consulta.UsuarioLike ? 'currentColor' : 'none'}
                            />
                            <span className="font-medium">{consulta.TotalLikes || 0}</span>
                          </button>
                        </div>
                        <button
                          onClick={() => cargarConsultaGuardada(consulta)}
                          className="px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                        >
                          Cargar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Panel Lateral Buscador de Consultas */}
      {mostrarBuscador && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-end z-50">
          <div className="bg-white h-full w-full max-w-md shadow-2xl flex flex-col">
            <div className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white p-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Buscar Consultas</h3>
              <button
                onClick={() => {
                  setMostrarBuscador(false);
                  setTerminoBusqueda('');
                  setResultadosBusqueda([]);
                }}
                className="text-white hover:bg-white/20 rounded p-1 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-gray-200">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={terminoBusqueda}
                  onChange={(e) => {
                    setTerminoBusqueda(e.target.value);
                    buscarConsultas(e.target.value);
                  }}
                  placeholder="Buscar en nombre, descripción o SQL..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Busca palabras clave en cualquier parte de tus consultas guardadas
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {buscando ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                </div>
              ) : !terminoBusqueda.trim() ? (
                <div className="text-center text-gray-500 py-8">
                  <Search className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p className="font-medium">Escribe para buscar</p>
                  <p className="text-sm mt-2">
                    Ingresa un término para buscar en tus consultas guardadas
                  </p>
                </div>
              ) : resultadosBusqueda.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <p className="font-medium">No se encontraron resultados</p>
                  <p className="text-sm mt-2">
                    Intenta con otros términos de búsqueda
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-sm text-gray-600 mb-3">
                    {resultadosBusqueda.length} resultado{resultadosBusqueda.length !== 1 ? 's' : ''} encontrado{resultadosBusqueda.length !== 1 ? 's' : ''}
                  </div>
                  {resultadosBusqueda.map((consulta) => (
                    <div
                      key={consulta.ID}
                      className="bg-gray-50 border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-semibold text-gray-800">{consulta.Nombre}</h4>
                          {consulta.CodigoUnico && (
                            <span className="inline-block mt-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-mono rounded">
                              {consulta.CodigoUnico}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => eliminarConsultaGuardada(consulta.ID)}
                          className="text-red-500 hover:text-red-700 transition-colors"
                          title="Eliminar consulta"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-sm text-gray-600 mb-2">{consulta.Descripcion}</p>
                      {consulta.EmailUsuario && (
                        <p className="text-xs text-gray-500 mb-2">Por: {consulta.EmailUsuario}</p>
                      )}
                      
                      {/* Previsualización del SQL */}
                      <div className="bg-gray-100 rounded p-2 mb-3 max-h-20 overflow-hidden">
                        <code className="text-xs text-gray-700">
                          {consulta.ConsultaSQL.substring(0, 150)}
                          {consulta.ConsultaSQL.length > 150 && '...'}
                        </code>
                      </div>
                      
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <div className="flex items-center space-x-4">
                          <span>{new Date(consulta.FechaCreacion).toLocaleDateString('es-ES')}</span>
                          <button
                            onClick={() => darLike(consulta.ID)}
                            className={`flex items-center space-x-1 transition-colors ${
                              consulta.UsuarioLike 
                                ? 'text-red-500 hover:text-red-600' 
                                : 'text-gray-400 hover:text-red-500'
                            }`}
                            title={consulta.UsuarioLike ? 'Quitar like' : 'Dar like'}
                          >
                            <Heart 
                              className="w-4 h-4" 
                              fill={consulta.UsuarioLike ? 'currentColor' : 'none'}
                            />
                            <span className="font-medium">{consulta.TotalLikes || 0}</span>
                          </button>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => {
                              cargarConsultaGuardada(consulta);
                              setMostrarBuscador(false);
                              setTerminoBusqueda('');
                              setResultadosBusqueda([]);
                            }}
                            className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                          >
                            Cargar
                          </button>
                          <button
                            onClick={() => {
                              ejecutarSQL(consulta.ConsultaSQL);
                              setMostrarBuscador(false);
                              setTerminoBusqueda('');
                              setResultadosBusqueda([]);
                            }}
                            className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 transition-colors flex items-center"
                          >
                            <Play className="w-3 h-3 mr-1" />
                            Ejecutar
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
