'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, Loader2, Network, Maximize2, Minimize2 } from 'lucide-react';
import ReactFlow, {
  Node,
  Edge,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
  ConnectionLineType,
  Handle,
  Position,
} from 'reactflow';
import 'reactflow/dist/style.css';

interface DiagramaERModalProps {
  isOpen: boolean;
  onClose: () => void;
  tablaId: number;
  tablaNombre: string;
  esquema: string;
}

interface Relacion {
  nombreRelacion: string;
  esquemaOrigen: string;
  tablaOrigen: string;
  columnaOrigen: string;
  esquemaDestino: string;
  tablaDestino: string;
  columnaDestino: string;
}

interface Columna {
  nombre: string;
  tipoDato: string;
  esPrimaryKey: boolean;
}

// Componente personalizado para los nodos de tabla
const TableNode = ({ data }: { data: any }) => {
  const isMainTable = data.isMain;
  const nivel = data.nivel || 0;
  
  // Colores según el nivel
  const borderColor = isMainTable ? 'border-blue-500' : (nivel === 1 ? 'border-gray-400' : 'border-gray-300');
  const headerBg = isMainTable ? 'bg-blue-500' : (nivel === 1 ? 'bg-gray-600' : 'bg-gray-500');
  const opacity = nivel === 2 ? 'opacity-80' : '';
  
  return (
    <div className={`bg-white border-2 rounded-lg shadow-lg min-w-[250px] relative ${borderColor} ${opacity}`}>
      {/* Handles para las conexiones */}
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: '#555', width: 8, height: 8 }}
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{ background: '#555', width: 8, height: 8 }}
      />
      <Handle
        type="target"
        position={Position.Top}
        style={{ background: '#555', width: 8, height: 8 }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: '#555', width: 8, height: 8 }}
      />
      
      {/* Header de la tabla */}
      <div className={`px-4 py-2 font-bold text-white rounded-t-lg ${headerBg}`}>
        <div className="text-sm opacity-80">{data.esquema}</div>
        <div>{data.tabla}</div>
      </div>
      
      {/* Columnas */}
      <div className="max-h-[300px] overflow-y-auto">
        {data.columnas && data.columnas.map((col: Columna, idx: number) => (
          <div
            key={idx}
            className={`px-4 py-2 border-b border-gray-200 text-sm ${
              col.esPrimaryKey ? 'bg-yellow-50 font-semibold' : 'bg-white'
            } hover:bg-gray-50`}
          >
            <div className="flex items-center gap-2">
              {col.esPrimaryKey && <span className="text-yellow-600">🔑</span>}
              <span className="flex-1">{col.nombre}</span>
            </div>
            <div className="text-xs text-gray-500 mt-0.5">{col.tipoDato}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const nodeTypes = {
  tableNode: TableNode,
};

export default function DiagramaERModal({
  isOpen,
  onClose,
  tablaId,
  tablaNombre,
  esquema,
}: DiagramaERModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const loadRelaciones = useCallback(async () => {
    if (!tablaId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/tablas/${tablaId}/relaciones-sql`);
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('Error response:', errorData);
        throw new Error(errorData.details || errorData.error || 'Error al cargar las relaciones');
      }

      const data = await response.json();
      console.log('Datos de relaciones:', data);
      
      // Crear nodos para cada tabla
      const tablaActual = `${data.tablaActual.esquema}.${data.tablaActual.tabla}`;
      const tablasUnicas = new Set<string>([tablaActual]);
      const tablasNivel1 = new Set<string>();
      const tablasNivel2 = new Set<string>();
      
      // Agregar tablas relacionadas de nivel 1
      data.relacionesDesde.forEach((rel: Relacion) => {
        const key = `${rel.esquemaDestino}.${rel.tablaDestino}`;
        tablasUnicas.add(key);
        tablasNivel1.add(key);
      });
      
      data.relacionesHacia.forEach((rel: Relacion) => {
        const key = `${rel.esquemaOrigen}.${rel.tablaOrigen}`;
        tablasUnicas.add(key);
        tablasNivel1.add(key);
      });

      // Agregar tablas relacionadas de nivel 2
      if (data.relacionesNivel2) {
        data.relacionesNivel2.forEach((rel: Relacion) => {
          const origenKey = `${rel.esquemaOrigen}.${rel.tablaOrigen}`;
          const destinoKey = `${rel.esquemaDestino}.${rel.tablaDestino}`;
          
          if (origenKey !== tablaActual && !tablasNivel1.has(origenKey)) {
            tablasUnicas.add(origenKey);
            tablasNivel2.add(origenKey);
          }
          if (destinoKey !== tablaActual && !tablasNivel1.has(destinoKey)) {
            tablasUnicas.add(destinoKey);
            tablasNivel2.add(destinoKey);
          }
        });
      }

      // Si no hay columnas mapeadas para algunas tablas, no mostrar el diagrama vacío
      const tablasConColumnas = Array.from(tablasUnicas).filter(
        t => data.columnas[t] && data.columnas[t].length > 0
      );

      if (tablasConColumnas.length === 0) {
        setNodes([]);
        setEdges([]);
        setLoading(false);
        return;
      }

      // Calcular posiciones con 3 niveles (centro, nivel 1, nivel 2)
      const radius1 = 450; // Radio para nivel 1
      const radius2 = 850; // Radio para nivel 2
      
      const tablasNivel1Array = tablasConColumnas.filter(t => tablasNivel1.has(t));
      const tablasNivel2Array = tablasConColumnas.filter(t => tablasNivel2.has(t));
      
      const angleStep1 = (2 * Math.PI) / Math.max(tablasNivel1Array.length, 1);
      const angleStep2 = (2 * Math.PI) / Math.max(tablasNivel2Array.length, 1);

      const newNodes: Node[] = tablasConColumnas.map((tablaCompleta) => {
        const [esq, tbl] = tablaCompleta.split('.');
        const isMain = tablaCompleta === tablaActual;
        const isNivel1 = tablasNivel1.has(tablaCompleta);
        const isNivel2 = tablasNivel2.has(tablaCompleta);
        
        let x = 500; // Centro por defecto
        let y = 400;
        
        if (isMain) {
          // Tabla principal en el centro
          x = 500;
          y = 400;
        } else if (isNivel1) {
          // Tablas de nivel 1 en círculo cercano
          const index = tablasNivel1Array.indexOf(tablaCompleta);
          const angle = index * angleStep1;
          x = 500 + radius1 * Math.cos(angle);
          y = 400 + radius1 * Math.sin(angle);
        } else if (isNivel2) {
          // Tablas de nivel 2 en círculo lejano
          const index = tablasNivel2Array.indexOf(tablaCompleta);
          const angle = index * angleStep2;
          x = 500 + radius2 * Math.cos(angle);
          y = 400 + radius2 * Math.sin(angle);
        }

        return {
          id: tablaCompleta,
          type: 'tableNode',
          position: { x, y },
          data: {
            esquema: esq,
            tabla: tbl,
            columnas: data.columnas[tablaCompleta] || [],
            isMain,
            nivel: isMain ? 0 : (isNivel1 ? 1 : 2),
          },
        };
      });

      // Crear edges para las relaciones
      const newEdges: Edge[] = [];
      
      data.relacionesDesde.forEach((rel: Relacion, idx: number) => {
        const sourceId = `${rel.esquemaOrigen}.${rel.tablaOrigen}`;
        const targetId = `${rel.esquemaDestino}.${rel.tablaDestino}`;
        
        console.log('📤 Relación desde:', { sourceId, targetId, columnas: `${rel.columnaOrigen} → ${rel.columnaDestino}` });
        
        // Verificar que ambos nodos existen
        const sourceExists = tablasConColumnas.includes(sourceId);
        const targetExists = tablasConColumnas.includes(targetId);
        
        if (!sourceExists || !targetExists) {
          console.warn(`⚠️ Nodo no encontrado: source=${sourceExists}, target=${targetExists}`);
          return;
        }
        
        newEdges.push({
          id: `desde-${idx}`,
          source: sourceId,
          target: targetId,
          type: 'smoothstep',
          label: `${rel.columnaOrigen}`,
          animated: false,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 16,
            height: 16,
            color: '#ef4444',
          },
          style: {
            stroke: '#ef4444',
            strokeWidth: 2,
          },
          labelStyle: {
            fill: '#000000',
            fontSize: 11,
            fontWeight: 600,
          },
          labelBgStyle: {
            fill: '#ffffff',
            fillOpacity: 0.95,
            stroke: '#ef4444',
            strokeWidth: 1,
          },
        });
      });
      
      data.relacionesHacia.forEach((rel: Relacion, idx: number) => {
        const sourceId = `${rel.esquemaOrigen}.${rel.tablaOrigen}`;
        const targetId = `${rel.esquemaDestino}.${rel.tablaDestino}`;
        
        console.log('📥 Relación hacia:', { sourceId, targetId, columnas: `${rel.columnaOrigen} → ${rel.columnaDestino}` });
        
        // Verificar que ambos nodos existen
        const sourceExists = tablasConColumnas.includes(sourceId);
        const targetExists = tablasConColumnas.includes(targetId);
        
        if (!sourceExists || !targetExists) {
          console.warn(`⚠️ Nodo no encontrado: source=${sourceExists}, target=${targetExists}`);
          return;
        }
        
        newEdges.push({
          id: `hacia-${idx}`,
          source: sourceId,
          target: targetId,
          type: 'smoothstep',
          label: `${rel.columnaOrigen}`,
          animated: false,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 16,
            height: 16,
            color: '#22c55e',
          },
          style: {
            stroke: '#22c55e',
            strokeWidth: 2,
          },
          labelStyle: {
            fill: '#000000',
            fontSize: 11,
            fontWeight: 600,
          },
          labelBgStyle: {
            fill: '#ffffff',
            fillOpacity: 0.95,
            stroke: '#22c55e',
            strokeWidth: 1,
          },
        });
      });

      // Agregar edges de nivel 2
      if (data.relacionesNivel2) {
        data.relacionesNivel2.forEach((rel: Relacion, idx: number) => {
          const sourceId = `${rel.esquemaOrigen}.${rel.tablaOrigen}`;
          const targetId = `${rel.esquemaDestino}.${rel.tablaDestino}`;
          
          console.log('🔗 Relación nivel 2:', { sourceId, targetId, columnas: `${rel.columnaOrigen}` });
          
          // Verificar que ambos nodos existen
          const sourceExists = tablasConColumnas.includes(sourceId);
          const targetExists = tablasConColumnas.includes(targetId);
          
          if (!sourceExists || !targetExists) {
            return;
          }
          
          newEdges.push({
            id: `nivel2-${idx}`,
            source: sourceId,
            target: targetId,
            type: 'smoothstep',
            label: `${rel.columnaOrigen}`,
            animated: false,
            markerEnd: {
              type: MarkerType.ArrowClosed,
              width: 14,
              height: 14,
              color: '#94a3b8',
            },
            style: {
              stroke: '#94a3b8',
              strokeWidth: 1.5,
              strokeDasharray: '5,5',
            },
            labelStyle: {
              fill: '#64748b',
              fontSize: 10,
              fontWeight: 500,
            },
            labelBgStyle: {
              fill: '#ffffff',
              fillOpacity: 0.9,
              stroke: '#94a3b8',
              strokeWidth: 1,
            },
          });
        });
      }

      console.log('=== DIAGRAMA ER DEBUG ===');
      console.log('Nodos creados:', newNodes.map(n => ({ id: n.id, pos: n.position })));
      console.log('Edges creados:', newEdges.map(e => ({ 
        id: e.id, 
        source: e.source, 
        target: e.target,
        label: e.label,
        color: e.style?.stroke
      })));
      console.log('Total nodos:', newNodes.length, 'Total edges:', newEdges.length);
      console.log('Relaciones desde:', data.relacionesDesde.length, 'Relaciones hacia:', data.relacionesHacia.length);

      if (newEdges.length === 0) {
        console.warn('⚠️ No se crearon edges');
      } else {
        console.log('✅ Edges creados correctamente');
      }

      setNodes(newNodes);
      setEdges(newEdges);
      
      // Verificar que los edges se aplicaron
      setTimeout(() => {
        console.log('Edges después de setEdges:', newEdges.length);
      }, 100);

    } catch (err) {
      console.error('Error al cargar relaciones:', err);
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  }, [tablaId, setNodes, setEdges]);

  useEffect(() => {
    if (isOpen) {
      loadRelaciones();
    }
  }, [isOpen, loadRelaciones]);

  if (!isOpen) return null;

  return (
    <div 
      className={`fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center ${
        isFullscreen ? 'p-0' : 'p-4'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div 
        className={`bg-white rounded-lg shadow-xl flex flex-col ${
          isFullscreen ? 'w-full h-full' : 'w-[95vw] h-[90vh] max-w-[1600px]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-500 to-blue-600 text-white">
          <div className="flex items-center gap-3">
            <Network className="w-6 h-6" />
            <div>
              <h2 className="text-xl font-bold">
                Diagrama de Relaciones
              </h2>
              <p className="text-sm opacity-90">
                {esquema}.{tablaNombre}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-2 hover:bg-blue-700 rounded-lg transition-colors"
              title={isFullscreen ? 'Salir pantalla completa' : 'Pantalla completa'}
            >
              {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-blue-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 relative bg-gray-50">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
                <p className="text-gray-600">Cargando diagrama de relaciones...</p>
              </div>
            </div>
          ) : error ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center max-w-md">
                <div className="text-red-600 mb-4">
                  <X className="w-16 h-16 mx-auto" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Error al cargar el diagrama</h3>
                <p className="text-gray-600">{error}</p>
              </div>
            </div>
          ) : nodes.length === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center max-w-md">
                <Network className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Sin relaciones definidas</h3>
                <p className="text-gray-600">
                  Esta tabla no tiene relaciones definidas en el catálogo. 
                  Puedes crear relaciones desde la vista de columnas haciendo clic en "Gestionar Relaciones".
                </p>
              </div>
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
              minZoom={0.1}
              maxZoom={2}
              defaultEdgeOptions={{
                type: 'smoothstep',
                animated: false,
                style: { strokeWidth: 2, stroke: '#666' }
              }}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="#ffffff" gap={20} size={1} />
              <Controls />
              <MiniMap 
                nodeColor={(node) => node.data.isMain ? '#3b82f6' : '#6b7280'}
                maskColor="rgba(255, 255, 255, 0.8)"
                zoomable
              />
            </ReactFlow>
          )}
        </div>

        {/* Footer con leyenda */}
        <div className="border-t p-4 bg-white">
          <div className="flex items-center justify-center gap-6 text-sm flex-wrap">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-blue-500 rounded"></div>
              <span>Tabla principal</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-12 h-0.5 bg-red-500"></div>
              <span>→</span>
              <span>Relaciones desde (Nivel 1)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-12 h-0.5 bg-green-500"></div>
              <span>→</span>
              <span>Relaciones hacia (Nivel 1)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-12 h-0.5 bg-gray-400" style={{ strokeDasharray: '5,5', borderTop: '2px dashed #94a3b8' }}></div>
              <span>→</span>
              <span>Relaciones Nivel 2</span>
            </div>
          </div>
          <div className="text-center text-xs text-gray-500 mt-2">
            Se muestran 2 niveles de relaciones: directas y de las tablas relacionadas
          </div>
        </div>
      </div>
    </div>
  );
}
