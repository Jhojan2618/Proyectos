import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Users,
  Search,
  Mail,
  Calendar,
  User,
  Baby,
  Eye,
  RefreshCw,
  Plus,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface Hijo {
  id: string;
  nombre: string;
  email: string;
  rol: string;
  activo: boolean;
  verificado: boolean;
  fecha_registro: string;
  edad?: number;
  grado?: string;
}

interface HijosSectionProps {
  onHijoSeleccionado?: (hijoId: string) => void;
}

export const HijosSection = ({ onHijoSeleccionado }: HijosSectionProps = {}) => {
  const [hijos, setHijos] = useState<Hijo[]>([]);
  const [estudiantesDisponibles, setEstudiantesDisponibles] = useState<Hijo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingEstudiantes, setLoadingEstudiantes] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaEstudiantes, setBusquedaEstudiantes] = useState("");
  const [dialogAgregarAbierto, setDialogAgregarAbierto] = useState(false);
  const [agregando, setAgregando] = useState<string | null>(null);
  const { toast } = useToast();

  const cargarHijos = async (busquedaParam?: string) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (busquedaParam && busquedaParam.trim()) {
        params.append("busqueda", busquedaParam.trim());
      }

      const queryString = params.toString();
      const endpoint = `/usuarios/mis-hijos${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<Hijo[]>(endpoint);
      setHijos(data || []);
    } catch (error: any) {
      console.error("Error al cargar hijos:", error);
      if (error.message?.includes("403")) {
        toast({
          title: "Acceso denegado",
          description: "Solo los padres pueden acceder a esta sección",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "No se pudieron cargar los hijos",
          variant: "destructive",
        });
      }
      setHijos([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarHijos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (dialogAgregarAbierto) {
      cargarEstudiantesDisponibles();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogAgregarAbierto]);

  const handleBuscar = () => {
    cargarHijos(busqueda);
  };

  const handleLimpiar = () => {
    setBusqueda("");
    cargarHijos("");
  };

  const cargarEstudiantesDisponibles = async (busquedaParam?: string) => {
    try {
      setLoadingEstudiantes(true);
      const params = new URLSearchParams();
      if (busquedaParam && busquedaParam.trim()) {
        params.append("busqueda", busquedaParam.trim());
      }

      const queryString = params.toString();
      const endpoint = `/usuarios/estudiantes-disponibles${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<Hijo[]>(endpoint);
      setEstudiantesDisponibles(data || []);
    } catch (error: any) {
      console.error("Error al cargar estudiantes disponibles:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los estudiantes disponibles",
        variant: "destructive",
      });
      setEstudiantesDisponibles([]);
    } finally {
      setLoadingEstudiantes(false);
    }
  };

  const handleAgregarHijo = async (hijoId: string, nombreHijo: string) => {
    try {
      setAgregando(hijoId);
      await apiClient.post(`/usuarios/mis-hijos/${hijoId}`);
      toast({
        title: "Éxito",
        description: `${nombreHijo} agregado como hijo exitosamente`,
      });
      // Recargar lista de hijos y estudiantes disponibles
      await cargarHijos(busqueda);
      await cargarEstudiantesDisponibles(busquedaEstudiantes);
    } catch (error: any) {
      console.error("Error al agregar hijo:", error);
      toast({
        title: "Error",
        description: error?.data?.detail || "No se pudo agregar el hijo",
        variant: "destructive",
      });
    } finally {
      setAgregando(null);
    }
  };

  const handleQuitarHijo = async (hijoId: string, nombreHijo: string) => {
    try {
      setAgregando(hijoId);
      await apiClient.delete(`/usuarios/mis-hijos/${hijoId}`);
      toast({
        title: "Éxito",
        description: `${nombreHijo} eliminado de tu lista de hijos`,
      });
      // Recargar lista de hijos y estudiantes disponibles
      await cargarHijos(busqueda);
      await cargarEstudiantesDisponibles(busquedaEstudiantes);
    } catch (error: any) {
      console.error("Error al quitar hijo:", error);
      toast({
        title: "Error",
        description: error?.data?.detail || "No se pudo quitar el hijo",
        variant: "destructive",
      });
    } finally {
      setAgregando(null);
    }
  };

  const formatFecha = (fecha: string) => {
    return new Date(fecha).toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-primary flex items-center gap-2">
          <Baby className="h-8 w-8" />
          Mis Hijos
        </h2>
        <p className="text-muted-foreground mt-1">
          Gestiona y busca a tus hijos por nombre de usuario
        </p>
      </div>

      {/* Buscador y Agregar Hijo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary flex items-center gap-2">
              <Search className="h-5 w-5" />
              Buscar Hijo
            </CardTitle>
            <CardDescription>
              Busca por nombre de usuario o email
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder="Buscar por nombre o email..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleBuscar();
                    }
                  }}
                />
              </div>
              <Button onClick={handleBuscar} disabled={loading}>
                <Search className="h-4 w-4 mr-2" />
                Buscar
              </Button>
              {busqueda && (
                <Button variant="outline" onClick={handleLimpiar}>
                  Limpiar
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Agregar Hijo
            </CardTitle>
            <CardDescription>
              Busca y agrega estudiantes como hijos
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Dialog open={dialogAgregarAbierto} onOpenChange={setDialogAgregarAbierto}>
              <DialogTrigger asChild>
                <Button className="w-full">
                  <Plus className="h-4 w-4 mr-2" />
                  Agregar Nuevo Hijo
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Agregar Hijo</DialogTitle>
                  <DialogDescription>
                    Busca estudiantes disponibles para agregarlos como hijos
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Input
                        placeholder="Buscar estudiante por nombre o email..."
                        value={busquedaEstudiantes}
                        onChange={(e) => {
                          setBusquedaEstudiantes(e.target.value);
                          cargarEstudiantesDisponibles(e.target.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            cargarEstudiantesDisponibles(busquedaEstudiantes);
                          }
                        }}
                      />
                    </div>
                    <Button
                      onClick={() => cargarEstudiantesDisponibles(busquedaEstudiantes)}
                      disabled={loadingEstudiantes}
                    >
                      <Search className="h-4 w-4 mr-2" />
                      Buscar
                    </Button>
                  </div>

                  {loadingEstudiantes ? (
                    <div className="text-center py-8">
                      <div className="animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
                      <p className="text-sm text-muted-foreground">Buscando estudiantes...</p>
                    </div>
                  ) : estudiantesDisponibles.length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">
                        {busquedaEstudiantes
                          ? "No se encontraron estudiantes con ese criterio"
                          : "Busca estudiantes para agregarlos"}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {estudiantesDisponibles.map((estudiante) => (
                        <div
                          key={estudiante.id}
                          className="flex items-center justify-between p-3 border rounded-md hover:bg-muted/50"
                        >
                          <div className="flex-1">
                            <p className="font-medium">{estudiante.nombre}</p>
                            <p className="text-sm text-muted-foreground">{estudiante.email}</p>
                            {estudiante.edad && (
                              <p className="text-xs text-muted-foreground">
                                {estudiante.edad} años {estudiante.grado && `- ${estudiante.grado}`}
                              </p>
                            )}
                          </div>
                          <Button
                            size="sm"
                            onClick={() => handleAgregarHijo(estudiante.id, estudiante.nombre)}
                            disabled={agregando === estudiante.id}
                          >
                            {agregando === estudiante.id ? (
                              <>
                                <div className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                                Agregando...
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3 mr-2" />
                                Agregar
                              </>
                            )}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDialogAgregarAbierto(false);
                      setBusquedaEstudiantes("");
                    }}
                  >
                    Cerrar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>

      {/* Lista de Hijos */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary flex items-center gap-2">
            <Users className="h-5 w-5" />
            Lista de Hijos
          </CardTitle>
          <CardDescription>
            {hijos.length === 0
              ? "No hay hijos registrados"
              : `${hijos.length} hijo${hijos.length !== 1 ? "s" : ""} encontrado${hijos.length !== 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-muted-foreground">Cargando hijos...</p>
            </div>
          ) : hijos.length === 0 ? (
            <div className="text-center py-12">
              <Baby className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">
                {busqueda
                  ? "No se encontraron hijos con ese criterio de búsqueda"
                  : "No tienes hijos asignados"}
              </p>
              {busqueda && (
                <Button
                  variant="outline"
                  onClick={handleLimpiar}
                  className="mt-4"
                >
                  Limpiar búsqueda
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Edad</TableHead>
                    <TableHead>Grado</TableHead>
                    <TableHead>Fecha Registro</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {hijos.map((hijo) => (
                    <TableRow key={hijo.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <button
                            onClick={() => onHijoSeleccionado?.(hijo.id)}
                            className="hover:text-primary transition-colors text-left"
                            title="Ver overview de este hijo"
                          >
                            {hijo.nombre}
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          {hijo.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Badge
                            variant={hijo.activo ? "default" : "destructive"}
                          >
                            {hijo.activo ? "Activo" : "Inactivo"}
                          </Badge>
                          {hijo.verificado ? (
                            <Badge variant="secondary">Verificado</Badge>
                          ) : (
                            <Badge variant="outline">No verificado</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {hijo.edad ? `${hijo.edad} años` : "-"}
                      </TableCell>
                      <TableCell>{hijo.grado || "-"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {formatFecha(hijo.fecha_registro)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            if (confirm(`¿Estás seguro de quitar a ${hijo.nombre} de tu lista de hijos?`)) {
                              handleQuitarHijo(hijo.id, hijo.nombre);
                            }
                          }}
                          disabled={agregando === hijo.id}
                        >
                          {agregando === hijo.id ? (
                            <>
                              <div className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                              Quitando...
                            </>
                          ) : (
                            <>
                              <X className="h-3 w-3 mr-2" />
                              Quitar
                            </>
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

