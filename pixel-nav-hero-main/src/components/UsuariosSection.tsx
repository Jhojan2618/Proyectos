import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Eye,
  UserCheck,
  UserX,
  Mail,
  Calendar,
  Shield,
  GraduationCap,
  User,
  Baby,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: "admin" | "padre" | "estudiante" | "docente";
  activo: boolean;
  verificado: boolean;
  fecha_registro: string;
  edad?: number;
  grado?: string;
}

export const UsuariosSection = () => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtroRol, setFiltroRol] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [skip, setSkip] = useState(0);
  const [limit, setLimit] = useState(10);
  const [totalUsuarios, setTotalUsuarios] = useState(0);
  const { toast } = useToast();

  const cargarUsuarios = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filtroRol) {
        params.append("rol", filtroRol);
      }
      params.append("skip", skip.toString());
      params.append("limit", limit.toString());

      const queryString = params.toString();
      const endpoint = `/usuarios${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<Usuario[]>(endpoint);
      setUsuarios(data);
      // En una implementación real, el backend debería devolver el total
      // Por ahora usamos la longitud de los datos
      setTotalUsuarios(data.length);
    } catch (error: any) {
      console.error("Error al cargar usuarios:", error);
      if (error.message?.includes("403")) {
        toast({
          title: "Acceso denegado",
          description: "Solo los administradores pueden ver esta sección",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "No se pudieron cargar los usuarios",
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, [filtroRol, skip, limit]);

  const verDetalleUsuario = async (usuarioId: string) => {
    try {
      const data = await apiClient.get<Usuario>(`/usuarios/${usuarioId}`);
      setUsuarioSeleccionado(data);
    } catch (error: any) {
      console.error("Error al obtener usuario:", error);
      toast({
        title: "Error",
        description: error.message || "No se pudo obtener la información del usuario",
        variant: "destructive",
      });
    }
  };

  const getRolIcon = (rol: string) => {
    switch (rol) {
      case "admin":
        return <Shield className="h-4 w-4" />;
      case "docente":
        return <GraduationCap className="h-4 w-4" />;
      case "padre":
        return <User className="h-4 w-4" />;
      case "estudiante":
        return <Baby className="h-4 w-4" />;
      default:
        return <User className="h-4 w-4" />;
    }
  };

  const getRolBadge = (rol: string) => {
    const variants = {
      admin: "destructive",
      docente: "default",
      padre: "secondary",
      estudiante: "outline",
    } as const;

    return (
      <Badge variant={variants[rol as keyof typeof variants] || "outline"}>
        <span className="flex items-center gap-1">
          {getRolIcon(rol)}
          {rol.toUpperCase()}
        </span>
      </Badge>
    );
  };

  const formatFecha = (fecha: string) => {
    return new Date(fecha).toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const usuariosFiltrados = usuarios.filter((usuario) => {
    if (!busqueda) return true;
    const searchLower = busqueda.toLowerCase();
    return (
      usuario.nombre.toLowerCase().includes(searchLower) ||
      usuario.email.toLowerCase().includes(searchLower)
    );
  });

  const paginasTotales = Math.ceil(totalUsuarios / limit);
  const paginaActual = Math.floor(skip / limit) + 1;

  return (
    <div className="space-y-6">
      {/* Header y Filtros */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary flex items-center gap-2">
            <Users className="h-5 w-5" />
            Gestión de Usuarios
          </CardTitle>
          <CardDescription>
            Administra y visualiza los usuarios del sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-end">
            {/* Búsqueda */}
            <div className="flex-1 min-w-[200px]">
              <Label htmlFor="busqueda">Buscar</Label>
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="busqueda"
                  placeholder="Nombre o email..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            {/* Filtro por Rol */}
            <div className="min-w-[150px]">
              <Label htmlFor="rol">Filtrar por Rol</Label>
              <Select
                value={filtroRol || "todos"}
                onValueChange={(value) => setFiltroRol(value === "todos" ? null : value)}
              >
                <SelectTrigger id="rol">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los roles</SelectItem>
                  <SelectItem value="admin">Administrador</SelectItem>
                  <SelectItem value="docente">Docente</SelectItem>
                  <SelectItem value="padre">Padre</SelectItem>
                  <SelectItem value="estudiante">Estudiante</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Límite de resultados */}
            <div className="min-w-[120px]">
              <Label htmlFor="limit">Resultados por página</Label>
              <Select
                value={limit.toString()}
                onValueChange={(value) => {
                  setLimit(Number(value));
                  setSkip(0);
                }}
              >
                <SelectTrigger id="limit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabla de Usuarios */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle>Lista de Usuarios</CardTitle>
          <CardDescription>
            {usuariosFiltrados.length} usuario{usuariosFiltrados.length !== 1 ? "s" : ""}{" "}
            encontrado{usuariosFiltrados.length !== 1 ? "s" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-muted-foreground">Cargando usuarios...</p>
            </div>
          ) : usuariosFiltrados.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No se encontraron usuarios</p>
            </div>
          ) : (
            <>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Rol</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Verificado</TableHead>
                      <TableHead>Fecha Registro</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usuariosFiltrados.map((usuario) => (
                      <TableRow key={usuario.id}>
                        <TableCell className="font-medium">{usuario.nombre}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            {usuario.email}
                          </div>
                        </TableCell>
                        <TableCell>{getRolBadge(usuario.rol)}</TableCell>
                        <TableCell>
                          {usuario.activo ? (
                            <Badge variant="default" className="bg-green-500">
                              <UserCheck className="h-3 w-3 mr-1" />
                              Activo
                            </Badge>
                          ) : (
                            <Badge variant="destructive">
                              <UserX className="h-3 w-3 mr-1" />
                              Inactivo
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {usuario.verificado ? (
                            <Badge variant="outline" className="bg-green-500/20 text-green-500">
                              Verificado
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-yellow-500/20 text-yellow-500">
                              Pendiente
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Calendar className="h-4 w-4" />
                            {formatFecha(usuario.fecha_registro)}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => verDetalleUsuario(usuario.id)}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            Ver Detalle
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Paginación */}
              {paginasTotales > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    Página {paginaActual} de {paginasTotales}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSkip(Math.max(0, skip - limit))}
                      disabled={skip === 0}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSkip(skip + limit)}
                      disabled={skip + limit >= totalUsuarios}
                    >
                      Siguiente
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Dialog de Detalle de Usuario */}
      <Dialog
        open={usuarioSeleccionado !== null}
        onOpenChange={() => setUsuarioSeleccionado(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Detalle de Usuario</DialogTitle>
            <DialogDescription>
              Información completa del usuario seleccionado
            </DialogDescription>
          </DialogHeader>
          {usuarioSeleccionado && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Nombre</Label>
                  <p className="font-semibold">{usuarioSeleccionado.nombre}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-semibold">{usuarioSeleccionado.email}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Rol</Label>
                  <div className="mt-1">{getRolBadge(usuarioSeleccionado.rol)}</div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Estado</Label>
                  <div className="mt-1">
                    {usuarioSeleccionado.activo ? (
                      <Badge variant="default" className="bg-green-500">
                        <UserCheck className="h-3 w-3 mr-1" />
                        Activo
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <UserX className="h-3 w-3 mr-1" />
                        Inactivo
                      </Badge>
                    )}
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Verificado</Label>
                  <div className="mt-1">
                    {usuarioSeleccionado.verificado ? (
                      <Badge variant="outline" className="bg-green-500/20 text-green-500">
                        Verificado
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-yellow-500/20 text-yellow-500">
                        Pendiente
                      </Badge>
                    )}
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Fecha de Registro</Label>
                  <p className="font-semibold">
                    {formatFecha(usuarioSeleccionado.fecha_registro)}
                  </p>
                </div>
                {usuarioSeleccionado.edad && (
                  <div>
                    <Label className="text-muted-foreground">Edad</Label>
                    <p className="font-semibold">{usuarioSeleccionado.edad} años</p>
                  </div>
                )}
                {usuarioSeleccionado.grado && (
                  <div>
                    <Label className="text-muted-foreground">Grado</Label>
                    <p className="font-semibold">{usuarioSeleccionado.grado}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

