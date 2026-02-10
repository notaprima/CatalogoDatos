'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  Plus, 
  Edit2, 
  Trash2, 
  Save, 
  X, 
  Loader2, 
  ChevronLeft,
  Shield,
  UserCheck
} from 'lucide-react';

interface Usuario {
  ID: number;
  Usuario: string;
  Nombre: string;
  Email: string;
  Rol: string;
  EsAdmin: boolean;
  Activo: boolean;
  FechaCreacion: string;
  AreasNegocio: string;
}

interface FormularioUsuario {
  usuario: string;
  password?: string;
  nombre: string;
  email: string;
  rol: string;
  activo: boolean;
  areasNegocio: string[];
}

export default function GestionUsuariosPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [areasNegocioDisponibles, setAreasNegocioDisponibles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  
  const [mostrarModal, setMostrarModal] = useState(false);
  const [editando, setEditando] = useState<Usuario | null>(null);
  const [formulario, setFormulario] = useState<FormularioUsuario>({
    usuario: '',
    password: '',
    nombre: '',
    email: '',
    rol: 'Lector',
    activo: true,
    areasNegocio: []
  });

  useEffect(() => {
    if (!authLoading && (!user || user.role !== 'Administrador')) {
      router.push('/');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && user.role === 'Administrador') {
      cargarUsuarios();
      cargarAreasNegocio();
    }
  }, [user]);

  const cargarUsuarios = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/usuarios');
      if (response.ok) {
        const data = await response.json();
        setUsuarios(data);
      }
    } catch (error) {
      console.error('Error cargando usuarios:', error);
      alert('Error al cargar los usuarios');
    } finally {
      setLoading(false);
    }
  };

  const cargarAreasNegocio = async () => {
    try {
      const response = await fetch('/api/areas-negocio');
      if (response.ok) {
        const data = await response.json();
        console.log('Áreas de negocio recibidas:', data);
        const areas = data.map((a: any) => a.AreaNegocio).filter((a: string) => a);
        console.log('Áreas procesadas:', areas);
        setAreasNegocioDisponibles(areas);
      } else {
        console.error('Error en respuesta:', response.status);
      }
    } catch (error) {
      console.error('Error cargando áreas de negocio:', error);
    }
  };

  const abrirModalNuevo = () => {
    setEditando(null);
    setFormulario({
      usuario: '',
      password: '',
      nombre: '',
      email: '',
      rol: 'Lector',
      activo: true,
      areasNegocio: []
    });
    setMostrarModal(true);
  };

  const abrirModalEditar = (usuario: Usuario) => {
    setEditando(usuario);
    setFormulario({
      usuario: usuario.Usuario,
      password: '', // Dejar vacío para no cambiar
      nombre: usuario.Nombre,
      email: usuario.Email || '',
      rol: usuario.Rol || 'Lector',
      activo: usuario.Activo,
      areasNegocio: usuario.AreasNegocio ? usuario.AreasNegocio.split(', ').filter(a => a) : []
    });
    setMostrarModal(true);
  };

  const guardarUsuario = async () => {
    if (!formulario.usuario || !formulario.nombre) {
      alert('Usuario y nombre son obligatorios');
      return;
    }

    if (!editando && !formulario.password) {
      alert('La contraseña es obligatoria para nuevos usuarios');
      return;
    }

    setGuardando(true);
    try {
      const url = editando ? '/api/usuarios' : '/api/usuarios';
      const method = editando ? 'PUT' : 'POST';
      
      const body = editando 
        ? { id: editando.ID, ...formulario }
        : formulario;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Error al guardar el usuario');
      }

      setMostrarModal(false);
      cargarUsuarios();
    } catch (error: any) {
      console.error('Error guardando usuario:', error);
      alert(error.message || 'Error al guardar el usuario');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarUsuario = async (usuario: Usuario) => {
    if (usuario.Usuario === 'admin') {
      alert('No se puede eliminar el usuario administrador');
      return;
    }

    if (!confirm(`¿Estás seguro de eliminar el usuario "${usuario.Usuario}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/usuarios?id=${usuario.ID}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Error al eliminar el usuario');
      }

      cargarUsuarios();
    } catch (error) {
      console.error('Error eliminando usuario:', error);
      alert('Error al eliminar el usuario');
    }
  };

  const toggleAreaNegocio = (area: string) => {
    setFormulario(prev => ({
      ...prev,
      areasNegocio: prev.areasNegocio.includes(area)
        ? prev.areasNegocio.filter(a => a !== area)
        : [...prev.areasNegocio, area]
    }));
  };

  if (authLoading || loading) {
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
        <div className="max-w-7xl mx-auto px-6 py-4">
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
                <Users className="w-6 h-6 text-blue-600" />
                <h1 className="text-2xl font-bold text-gray-800">
                  Gestión de Usuarios
                </h1>
              </div>
            </div>
            <button
              onClick={abrirModalNuevo}
              className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4 mr-2" />
              Nuevo Usuario
            </button>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gradient-to-r from-blue-600 to-purple-600 text-white">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Usuario</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Nombre</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Email</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Rol</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Áreas de Negocio</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold">Estado</th>
                  <th className="px-6 py-4 text-center text-sm font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {usuarios.map((usuario) => (
                  <tr key={usuario.ID} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        {usuario.EsAdmin && (
                          <Shield className="w-4 h-4 text-yellow-500 mr-2" />
                        )}
                        <span className="font-medium text-gray-900">{usuario.Usuario}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-700">{usuario.Nombre}</td>
                    <td className="px-6 py-4 text-gray-600 text-sm">{usuario.Email || '-'}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        usuario.Rol === 'Administrador'
                          ? 'bg-yellow-100 text-yellow-800' 
                          : usuario.Rol === 'Editor'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {usuario.Rol || 'Lector'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-700">
                        {usuario.AreasNegocio || <span className="text-gray-400 italic">Sin áreas asignadas</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        usuario.Activo 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {usuario.Activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          onClick={() => abrirModalEditar(usuario)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Editar usuario"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {usuario.Usuario !== 'admin' && (
                          <button
                            onClick={() => eliminarUsuario(usuario)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Eliminar usuario"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {usuarios.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <Users className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p className="font-medium">No hay usuarios registrados</p>
              <p className="text-sm mt-2">Crea el primer usuario para comenzar</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal Crear/Editar Usuario */}
      {mostrarModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6 rounded-t-xl flex items-center justify-between sticky top-0">
              <h3 className="text-xl font-semibold">
                {editando ? 'Editar Usuario' : 'Nuevo Usuario'}
              </h3>
              <button
                onClick={() => setMostrarModal(false)}
                className="text-white hover:bg-white/20 rounded p-1 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Usuario */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Usuario *
                </label>
                <input
                  type="text"
                  value={formulario.usuario}
                  onChange={(e) => setFormulario({ ...formulario, usuario: e.target.value })}
                  placeholder="usuario123"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={editando !== null}
                />
              </div>

              {/* Nombre */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  value={formulario.nombre}
                  onChange={(e) => setFormulario({ ...formulario, nombre: e.target.value })}
                  placeholder="Juan Pérez"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  value={formulario.email}
                  onChange={(e) => setFormulario({ ...formulario, email: e.target.value })}
                  placeholder="usuario@empresa.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Contraseña */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Contraseña {!editando && '*'}
                </label>
                <input
                  type="password"
                  value={formulario.password || ''}
                  onChange={(e) => setFormulario({ ...formulario, password: e.target.value })}
                  placeholder={editando ? 'Dejar en blanco para no cambiar' : 'Contraseña'}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {editando && (
                  <p className="mt-1 text-xs text-gray-500">
                    Dejar en blanco si no deseas cambiar la contraseña
                  </p>
                )}
              </div>

              {/* onChange={(e) => setFormulario({ ...formulario, email: e.target.value })}
                  placeholder="usuario@empresa.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Rol */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Rol *
                </label>
                <select
                  value={formulario.rol}
                  onChange={(e) => setFormulario({ ...formulario, rol: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Administrador">Administrador</option>
                  <option value="Editor">Editor</option>
                  <option value="Lector">Lector</option>
                </select>
                <div className="mt-2 text-xs text-gray-600 space-y-1">
                  <p><strong>Administrador:</strong> Acceso total, gestión de usuarios</p>
                  <p><strong>Editor:</strong> Puede editar tablas y columnas</p>
                  <p><strong>Lector:</strong> Solo puede consultar información</p>
                </div>
              </div>

              {/* Estado */}
              {editando && (
                <div className="flex items-center space-x-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formulario.activo}
                      onChange={(e) => setFormulario({ ...formulario, activo: e.target.checked })}
                      className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                    />
                    <span className="text-sm text-gray-700 flex items-center">
                      <UserCheck className="w-4 h-4 mr-1 text-green-500" />
                      Usuario activo
                    </span>
                  </label>
                </div>
              )}

              {/* Áreas de Negocio */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Áreas de Negocio
                </label>
                <div className="border border-gray-300 rounded-lg p-4 max-h-60 overflow-y-auto">
                  {areasNegocioDisponibles.length === 0 ? (
                    <p className="text-sm text-gray-500 italic">No hay áreas de negocio disponibles</p>
                  ) : (
                    <div className="space-y-2">
                      {areasNegocioDisponibles.map((area) => (
                        <label key={area} className="flex items-center space-x-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                          <input
                            type="checkbox"
                            checked={formulario.areasNegocio.includes(area)}
                            onChange={() => toggleAreaNegocio(area)}
                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                          />
                          <span className="text-sm text-gray-700">{area}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Los usuarios verán las tablas de sus áreas asignadas más las del área "Todos"
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-gray-50 px-6 py-4 rounded-b-xl flex justify-end space-x-3 sticky bottom-0">
              <button
                onClick={() => setMostrarModal(false)}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={guardarUsuario}
                disabled={guardando}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 transition-colors flex items-center"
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
      )}
    </div>
  );
}
