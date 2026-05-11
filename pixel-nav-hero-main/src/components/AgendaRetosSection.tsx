import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
  Calendar,
  Plus,
  Target,
  Trophy,
  TrendingUp,
  CheckCircle2,
  Clock,
  Users,
  BarChart3,
  Award,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Reto {
  id: string;
  titulo: string;
  descripcion: string;
  tipo: "estudio" | "juego" | "equilibrio";
  objetivo: string;
  duracion_dias: number;
  puntos: number;
  activo: boolean;
  fecha_creacion: string;
}

interface ParticipacionReto {
  id: string;
  reto_id: string;
  usuario_id: string;
  fecha_inicio: string;
  progreso: number;
  completado: boolean;
  fecha_completado?: string;
}

interface RetoConParticipacion {
  participacion_id: string;
  reto: Reto;
  fecha_inicio: string;
  progreso: number;
  fecha_completado?: string;
}

export const AgendaRetosSection = ({ usuarioRol }: { usuarioRol: string }) => {
  const [retos, setRetos] = useState<Reto[]>([]);
  const [misRetosActivos, setMisRetosActivos] = useState<RetoConParticipacion[]>([]);
  const [misRetosCompletados, setMisRetosCompletados] = useState<RetoConParticipacion[]>([]);
  const [retoSeleccionado, setRetoSeleccionado] = useState<Reto | null>(null);
  const [participacionActual, setParticipacionActual] = useState<ParticipacionReto | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtroActivo, setFiltroActivo] = useState<boolean | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<string | null>(null);
  const [vistaActiva, setVistaActiva] = useState<"disponibles" | "activos" | "completados">("disponibles");
  const [dialogCrearAbierto, setDialogCrearAbierto] = useState(false);
  const [dialogParticiparAbierto, setDialogParticiparAbierto] = useState(false);
  const [dialogProgresoAbierto, setDialogProgresoAbierto] = useState(false);
  const [dialogDetallesAbierto, setDialogDetallesAbierto] = useState(false);
  const [dialogParticipantesAbierto, setDialogParticipantesAbierto] = useState(false);
  const { toast } = useToast();

  const [nuevoReto, setNuevoReto] = useState({
    titulo: "",
    descripcion: "",
    tipo: "estudio" as "estudio" | "juego" | "equilibrio",
    objetivo: "",
    duracion_dias: 7,
    puntos: 10,
  });

  const [progresoActual, setProgresoActual] = useState(0);
  const [participantes, setParticipantes] = useState<any[]>([]);

  const esAdmin = usuarioRol === "admin";
  const esDocente = usuarioRol === "docente";
  const puedeCrear = esAdmin || esDocente;

  const cargarRetos = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filtroActivo !== null) {
        params.append("activo", filtroActivo.toString());
      }
      if (filtroTipo) {
        params.append("tipo", filtroTipo);
      }

      const queryString = params.toString();
      const endpoint = `/retos${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<Reto[]>(endpoint);
      setRetos(data);
    } catch (error: any) {
      console.error("Error al cargar retos:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los retos",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const cargarMisRetosActivos = async () => {
    try {
      const data = await apiClient.get<RetoConParticipacion[]>("/retos/mis-retos/activos");
      setMisRetosActivos(data);
    } catch (error: any) {
      console.error("Error al cargar mis retos activos:", error);
    }
  };

  const cargarMisRetosCompletados = async () => {
    try {
      const data = await apiClient.get<RetoConParticipacion[]>("/retos/mis-retos/completados");
      setMisRetosCompletados(data);
    } catch (error: any) {
      console.error("Error al cargar mis retos completados:", error);
    }
  };

  const cargarParticipacion = async (retoId: string) => {
    try {
      // Buscar en mis retos activos
      const retoActivo = misRetosActivos.find((r) => r.reto.id === retoId);
      if (retoActivo) {
        const participacion: ParticipacionReto = {
          id: retoActivo.participacion_id,
          reto_id: retoId,
          usuario_id: "",
          fecha_inicio: retoActivo.fecha_inicio,
          progreso: retoActivo.progreso,
          completado: false,
        };
        setParticipacionActual(participacion);
        setProgresoActual(retoActivo.progreso);
        return participacion;
      }
    } catch (error: any) {
      console.error("Error al cargar participación:", error);
    }
    return null;
  };

  useEffect(() => {
    if (vistaActiva === "disponibles") {
      cargarRetos();
    } else if (vistaActiva === "activos") {
      cargarMisRetosActivos();
    } else {
      cargarMisRetosCompletados();
    }
  }, [vistaActiva, filtroActivo, filtroTipo]);

  useEffect(() => {
    if (vistaActiva === "activos" || vistaActiva === "completados") {
      cargarMisRetosActivos();
      cargarMisRetosCompletados();
    }
  }, []);

  const participarEnReto = async (retoId: string) => {
    try {
      await apiClient.post(`/retos/${retoId}/participar`);
      toast({
        title: "Éxito",
        description: "Te has inscrito en el reto exitosamente",
      });
      setDialogParticiparAbierto(false);
      cargarRetos();
      cargarMisRetosActivos();
    } catch (error: any) {
      console.error("Error al participar en reto:", error);
      const mensaje =
        error.message?.includes("Ya estás participando")
          ? "Ya estás participando en este reto"
          : error.message?.includes("no está activo")
          ? "Este reto no está activo"
          : "No se pudo inscribir en el reto";
      toast({
        title: "Error",
        description: mensaje,
        variant: "destructive",
      });
    }
  };

  const actualizarProgreso = async () => {
    if (!retoSeleccionado || !participacionActual) return;

    try {
      await apiClient.put(`/retos/${retoSeleccionado.id}/progreso`, {
        progreso: progresoActual,
      });
      toast({
        title: "Éxito",
        description: "Progreso actualizado exitosamente",
      });
      setDialogProgresoAbierto(false);
      cargarMisRetosActivos();
      if (progresoActual >= 100) {
        cargarMisRetosCompletados();
      }
    } catch (error: any) {
      console.error("Error al actualizar progreso:", error);
      toast({
        title: "Error",
        description: "No se pudo actualizar el progreso",
        variant: "destructive",
      });
    }
  };

  const crearReto = async () => {
    if (!nuevoReto.titulo || nuevoReto.titulo.length < 5) {
      toast({
        title: "Error de validación",
        description: "El título debe tener al menos 5 caracteres",
        variant: "destructive",
      });
      return;
    }

    if (!nuevoReto.descripcion || nuevoReto.descripcion.length < 10) {
      toast({
        title: "Error de validación",
        description: "La descripción debe tener al menos 10 caracteres",
        variant: "destructive",
      });
      return;
    }

    try {
      await apiClient.post("/retos", nuevoReto);
      toast({
        title: "Éxito",
        description: "Reto creado exitosamente",
      });
      setDialogCrearAbierto(false);
      setNuevoReto({
        titulo: "",
        descripcion: "",
        tipo: "estudio",
        objetivo: "",
        duracion_dias: 7,
        puntos: 10,
      });
      cargarRetos();
    } catch (error: any) {
      console.error("Error al crear reto:", error);
      toast({
        title: "Error",
        description: "No se pudo crear el reto",
        variant: "destructive",
      });
    }
  };

  const verParticipantes = async (retoId: string) => {
    try {
      const data = await apiClient.get(`/retos/${retoId}/participantes`);
      setParticipantes(data);
      setDialogParticipantesAbierto(true);
    } catch (error: any) {
      console.error("Error al cargar participantes:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los participantes",
        variant: "destructive",
      });
    }
  };

  const abrirDetalles = async (reto: Reto) => {
    setRetoSeleccionado(reto);
    await cargarParticipacion(reto.id);
    setDialogDetallesAbierto(true);
  };

  const getTipoLabel = (tipo: string) => {
    const tipos: Record<string, string> = {
      estudio: "Estudio",
      juego: "Juego",
      equilibrio: "Equilibrio",
    };
    return tipos[tipo] || tipo;
  };

  const getTipoBadge = (tipo: string) => {
    const variants: Record<string, "default" | "secondary" | "outline"> = {
      estudio: "default",
      juego: "secondary",
      equilibrio: "outline",
    };
    return <Badge variant={variants[tipo] || "outline"}>{getTipoLabel(tipo)}</Badge>;
  };

  const yaParticipa = (retoId: string) => {
    return misRetosActivos.some((r) => r.reto.id === retoId);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-primary flex items-center gap-2">
            <Calendar className="h-8 w-8" />
            Agenda y Retos
          </h2>
          <p className="text-muted-foreground mt-1">
            {esDocente
              ? "Crea y gestiona retos para los estudiantes"
              : "Participa en retos y gestiona tu agenda de actividades"}
          </p>
        </div>
        {puedeCrear && (
          <Dialog open={dialogCrearAbierto} onOpenChange={setDialogCrearAbierto}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Crear Reto
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Crear Nuevo Reto</DialogTitle>
                <DialogDescription>
                  Crea un nuevo reto para los usuarios
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="titulo">Título</Label>
                  <Input
                    id="titulo"
                    value={nuevoReto.titulo}
                    onChange={(e) =>
                      setNuevoReto({ ...nuevoReto, titulo: e.target.value })
                    }
                    placeholder="Ej: Estudio Diario por 7 Días"
                  />
                </div>
                <div>
                  <Label htmlFor="descripcion">Descripción</Label>
                  <Textarea
                    id="descripcion"
                    value={nuevoReto.descripcion}
                    onChange={(e) =>
                      setNuevoReto({ ...nuevoReto, descripcion: e.target.value })
                    }
                    placeholder="Describe el reto y sus objetivos..."
                    rows={4}
                  />
                </div>
                <div>
                  <Label htmlFor="objetivo">Objetivo</Label>
                  <Input
                    id="objetivo"
                    value={nuevoReto.objetivo}
                    onChange={(e) =>
                      setNuevoReto({ ...nuevoReto, objetivo: e.target.value })
                    }
                    placeholder="Ej: Estudiar 2 horas diarias durante 7 días"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="tipo">Tipo de Reto</Label>
                    <Select
                      value={nuevoReto.tipo}
                      onValueChange={(value: "estudio" | "juego" | "equilibrio") =>
                        setNuevoReto({ ...nuevoReto, tipo: value })
                      }
                    >
                      <SelectTrigger id="tipo">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="estudio">Estudio</SelectItem>
                        <SelectItem value="juego">Juego</SelectItem>
                        <SelectItem value="equilibrio">Equilibrio</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="duracion">Duración (días)</Label>
                    <Input
                      id="duracion"
                      type="number"
                      min="1"
                      max="365"
                      value={nuevoReto.duracion_dias}
                      onChange={(e) =>
                        setNuevoReto({
                          ...nuevoReto,
                          duracion_dias: parseInt(e.target.value) || 1,
                        })
                      }
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="puntos">Puntos de Recompensa</Label>
                  <Input
                    id="puntos"
                    type="number"
                    min="1"
                    max="1000"
                    value={nuevoReto.puntos}
                    onChange={(e) =>
                      setNuevoReto({
                        ...nuevoReto,
                        puntos: parseInt(e.target.value) || 10,
                      })
                    }
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogCrearAbierto(false)}>
                  Cancelar
                </Button>
                <Button onClick={crearReto}>Crear Reto</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Tabs de Vista - Solo para no docentes */}
      {!esDocente && (
        <div className="flex gap-2 border-b">
          <Button
            variant={vistaActiva === "disponibles" ? "default" : "ghost"}
            onClick={() => setVistaActiva("disponibles")}
          >
            <Target className="h-4 w-4 mr-2" />
            Retos Disponibles
          </Button>
          <Button
            variant={vistaActiva === "activos" ? "default" : "ghost"}
            onClick={() => setVistaActiva("activos")}
          >
            <TrendingUp className="h-4 w-4 mr-2" />
            Mis Retos Activos
          </Button>
          <Button
            variant={vistaActiva === "completados" ? "default" : "ghost"}
            onClick={() => setVistaActiva("completados")}
          >
            <Trophy className="h-4 w-4 mr-2" />
            Retos Completados
          </Button>
        </div>
      )}

      {/* Filtros (solo para retos disponibles) */}
      {vistaActiva === "disponibles" && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Filtros</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4">
              <div className="flex gap-2">
                <Button
                  variant={filtroActivo === null ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltroActivo(null)}
                >
                  Todos
                </Button>
                <Button
                  variant={filtroActivo === true ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltroActivo(true)}
                >
                  Activos
                </Button>
                <Button
                  variant={filtroActivo === false ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltroActivo(false)}
                >
                  Inactivos
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={filtroTipo === null ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltroTipo(null)}
                >
                  Todos los Tipos
                </Button>
                <Button
                  variant={filtroTipo === "estudio" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltroTipo("estudio")}
                >
                  Estudio
                </Button>
                <Button
                  variant={filtroTipo === "juego" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltroTipo("juego")}
                >
                  Juego
                </Button>
                <Button
                  variant={filtroTipo === "equilibrio" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFiltroTipo("equilibrio")}
                >
                  Equilibrio
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lista de Retos Disponibles */}
      {(esDocente || vistaActiva === "disponibles") && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">
              {esDocente ? "Retos Creados" : "Retos Disponibles"}
            </CardTitle>
            <CardDescription>
              {retos.length === 0
                ? "No hay retos disponibles"
                : `${retos.length} reto${retos.length !== 1 ? "s" : ""}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                <p className="text-muted-foreground">Cargando retos...</p>
              </div>
            ) : retos.length === 0 ? (
              <div className="text-center py-12">
                <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">No hay retos disponibles</p>
              </div>
            ) : (
              <div className="space-y-4">
                {retos.map((reto) => (
                  <Card key={reto.id} className="border-border">
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{reto.titulo}</h3>
                            {getTipoBadge(reto.tipo)}
                            {reto.activo ? (
                              <Badge variant="default" className="bg-green-500">
                                Activo
                              </Badge>
                            ) : (
                              <Badge variant="outline">Inactivo</Badge>
                            )}
                          </div>
                          <p className="text-muted-foreground mb-2">{reto.descripcion}</p>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Target className="h-4 w-4" />
                              <span>{reto.objetivo}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              <span>{reto.duracion_dias} días</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Award className="h-4 w-4" />
                              <span>{reto.puntos} puntos</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => abrirDetalles(reto)}
                          >
                            Ver Detalles
                          </Button>
                          {!esDocente && reto.activo && !yaParticipa(reto.id) && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setRetoSeleccionado(reto);
                                setDialogParticiparAbierto(true);
                              }}
                            >
                              Participar
                            </Button>
                          )}
                          {puedeCrear && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => verParticipantes(reto.id)}
                            >
                              <Users className="h-4 w-4 mr-2" />
                              Participantes
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Mis Retos Activos - Solo para no docentes */}
      {!esDocente && vistaActiva === "activos" && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Mis Retos Activos</CardTitle>
            <CardDescription>
              {misRetosActivos.length === 0
                ? "No tienes retos activos"
                : `${misRetosActivos.length} reto${misRetosActivos.length !== 1 ? "s" : ""} activo${misRetosActivos.length !== 1 ? "s" : ""}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {misRetosActivos.length === 0 ? (
              <div className="text-center py-12">
                <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">No tienes retos activos</p>
                <Button
                  className="mt-4"
                  onClick={() => setVistaActiva("disponibles")}
                >
                  Ver Retos Disponibles
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {misRetosActivos.map((item) => (
                  <Card key={item.participacion_id} className="border-border">
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{item.reto.titulo}</h3>
                            {getTipoBadge(item.reto.tipo)}
                          </div>
                          <p className="text-muted-foreground mb-3">{item.reto.descripcion}</p>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">Progreso</span>
                              <span className="font-medium">{item.progreso}%</span>
                            </div>
                            <Progress value={item.progreso} className="h-2" />
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-3">
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              <span>
                                Inicio: {new Date(item.fecha_inicio).toLocaleDateString("es-ES")}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Award className="h-4 w-4" />
                              <span>{item.reto.puntos} puntos</span>
                            </div>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            setRetoSeleccionado(item.reto);
                            setProgresoActual(item.progreso);
                            const participacion: ParticipacionReto = {
                              id: item.participacion_id,
                              reto_id: item.reto.id,
                              usuario_id: "",
                              fecha_inicio: item.fecha_inicio,
                              progreso: item.progreso,
                              completado: false,
                            };
                            setParticipacionActual(participacion);
                            setDialogProgresoAbierto(true);
                          }}
                        >
                          Actualizar Progreso
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Retos Completados - Solo para no docentes */}
      {!esDocente && vistaActiva === "completados" && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Retos Completados</CardTitle>
            <CardDescription>
              {misRetosCompletados.length === 0
                ? "No has completado ningún reto"
                : `${misRetosCompletados.length} reto${misRetosCompletados.length !== 1 ? "s" : ""} completado${misRetosCompletados.length !== 1 ? "s" : ""}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {misRetosCompletados.length === 0 ? (
              <div className="text-center py-12">
                <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">No has completado ningún reto aún</p>
              </div>
            ) : (
              <div className="space-y-4">
                {misRetosCompletados.map((item) => (
                  <Card key={item.participacion_id} className="border-border">
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{item.reto.titulo}</h3>
                            {getTipoBadge(item.reto.tipo)}
                            <Badge variant="default" className="bg-green-500">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Completado
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-3">
                            <div className="flex items-center gap-1">
                              <Award className="h-4 w-4" />
                              <span className="font-medium text-primary">
                                +{item.reto.puntos} puntos ganados
                              </span>
                            </div>
                            {item.fecha_completado && (
                              <div className="flex items-center gap-1">
                                <CheckCircle2 className="h-4 w-4" />
                                <span>
                                  Completado:{" "}
                                  {new Date(item.fecha_completado).toLocaleDateString("es-ES")}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Dialog de Participar */}
      <Dialog open={dialogParticiparAbierto} onOpenChange={setDialogParticiparAbierto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Participar en Reto</DialogTitle>
            <DialogDescription>
              ¿Estás seguro de que quieres participar en este reto?
            </DialogDescription>
          </DialogHeader>
          {retoSeleccionado && (
            <div className="py-4">
              <h4 className="font-semibold mb-2">{retoSeleccionado.titulo}</h4>
              <p className="text-muted-foreground mb-4">{retoSeleccionado.descripcion}</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duración:</span>
                  <span>{retoSeleccionado.duracion_dias} días</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Puntos:</span>
                  <span className="font-medium">{retoSeleccionado.puntos} puntos</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogParticiparAbierto(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => retoSeleccionado && participarEnReto(retoSeleccionado.id)}
            >
              Confirmar Participación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Actualizar Progreso */}
      <Dialog open={dialogProgresoAbierto} onOpenChange={setDialogProgresoAbierto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Actualizar Progreso</DialogTitle>
            <DialogDescription>
              Actualiza tu progreso en este reto (0-100%)
            </DialogDescription>
          </DialogHeader>
          {retoSeleccionado && (
            <div className="py-4 space-y-4">
              <div>
                <h4 className="font-semibold mb-2">{retoSeleccionado.titulo}</h4>
                <p className="text-sm text-muted-foreground">{retoSeleccionado.objetivo}</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Progreso: {progresoActual}%</Label>
                </div>
                <Slider
                  value={[progresoActual]}
                  onValueChange={(value) => setProgresoActual(value[0])}
                  max={100}
                  min={0}
                  step={1}
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>0%</span>
                  <span>100%</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogProgresoAbierto(false)}>
              Cancelar
            </Button>
            <Button onClick={actualizarProgreso}>Actualizar Progreso</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Detalles */}
      <Dialog open={dialogDetallesAbierto} onOpenChange={setDialogDetallesAbierto}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{retoSeleccionado?.titulo}</DialogTitle>
            <DialogDescription>{retoSeleccionado?.descripcion}</DialogDescription>
          </DialogHeader>
          {retoSeleccionado && (
            <div className="py-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Tipo</Label>
                  <div className="mt-1">{getTipoBadge(retoSeleccionado.tipo)}</div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Duración</Label>
                  <p className="mt-1">{retoSeleccionado.duracion_dias} días</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Puntos</Label>
                  <p className="mt-1 font-medium">{retoSeleccionado.puntos} puntos</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Estado</Label>
                  <div className="mt-1">
                    {retoSeleccionado.activo ? (
                      <Badge variant="default" className="bg-green-500">
                        Activo
                      </Badge>
                    ) : (
                      <Badge variant="outline">Inactivo</Badge>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <Label className="text-muted-foreground">Objetivo</Label>
                <p className="mt-1">{retoSeleccionado.objetivo}</p>
              </div>
              {participacionActual && (
                <div className="space-y-2 pt-4 border-t">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Tu Progreso</span>
                    <span className="font-medium">{participacionActual.progreso}%</span>
                  </div>
                  <Progress value={participacionActual.progreso} className="h-2" />
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogDetallesAbierto(false)}>
              Cerrar
            </Button>
            {retoSeleccionado && retoSeleccionado.activo && !yaParticipa(retoSeleccionado.id) && (
              <Button
                onClick={() => {
                  setDialogDetallesAbierto(false);
                  setDialogParticiparAbierto(true);
                }}
              >
                Participar
              </Button>
            )}
            {participacionActual && (
              <Button
                onClick={() => {
                  setDialogDetallesAbierto(false);
                  setDialogProgresoAbierto(true);
                }}
              >
                Actualizar Progreso
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Participantes (Admin) */}
      <Dialog open={dialogParticipantesAbierto} onOpenChange={setDialogParticipantesAbierto}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Participantes del Reto</DialogTitle>
            <DialogDescription>
              Lista de usuarios que participan en este reto
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {participantes.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground">No hay participantes en este reto</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuario</TableHead>
                    <TableHead>Progreso</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Fecha Inicio</TableHead>
                    <TableHead>Fecha Completado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {participantes.map((participante) => (
                    <TableRow key={participante.participacion_id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{participante.usuario.nombre}</p>
                          <p className="text-sm text-muted-foreground">
                            {participante.usuario.email}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={participante.progreso} className="h-2 w-24" />
                          <span className="text-sm">{participante.progreso}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {participante.completado ? (
                          <Badge variant="default" className="bg-green-500">
                            Completado
                          </Badge>
                        ) : (
                          <Badge variant="outline">En Progreso</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {new Date(participante.fecha_inicio).toLocaleDateString("es-ES")}
                      </TableCell>
                      <TableCell>
                        {participante.fecha_completado
                          ? new Date(participante.fecha_completado).toLocaleDateString("es-ES")
                          : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setDialogParticipantesAbierto(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

