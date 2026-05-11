import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bell, CheckCircle2, XCircle, AlertTriangle, Info, Trash2, CheckCheck, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Alerta {
  id: string;
  usuario_id: string;
  tipo: "exceso_juego" | "bajo_estudio" | "emocional";
  titulo: string;
  mensaje: string;
  prioridad: "baja" | "media" | "alta";
  leida: boolean;
  fecha_creacion: string;
  fecha_lectura?: string;
}

interface EstadisticasAlertas {
  total: number;
  no_leidas: number;
  alta_prioridad: number;
  por_tipo: {
    exceso_juego: number;
    bajo_estudio: number;
    emocional: number;
  };
}

interface AlertasSectionProps {
  usuarioRol: string;
  usuarioId: string;
  hijoId?: string | null;
}

export const AlertasSection = ({ usuarioRol, usuarioId, hijoId }: AlertasSectionProps) => {
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [estadisticas, setEstadisticas] = useState<EstadisticasAlertas | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtroLeida, setFiltroLeida] = useState<boolean | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<string | null>(null);
  const [alertaAEliminar, setAlertaAEliminar] = useState<string | null>(null);
  const [dialogCrearAbierto, setDialogCrearAbierto] = useState(false);
  const [hijos, setHijos] = useState<any[]>([]);
  const [hijoSeleccionadoId, setHijoSeleccionadoId] = useState<string | null>(hijoId || null);
  const { toast } = useToast();

  const [nuevaAlerta, setNuevaAlerta] = useState({
    usuario_id: "",
    tipo: "exceso_juego" as "exceso_juego" | "bajo_estudio" | "emocional",
    titulo: "",
    mensaje: "",
    prioridad: "media" as "baja" | "media" | "alta",
  });

  const esAdmin = usuarioRol === "admin";

  // Cargar hijos si es padre
  useEffect(() => {
    const cargarHijos = async () => {
      if (usuarioRol === "padre") {
        try {
          const data = await apiClient.get<any[]>("/usuarios/mis-hijos");
          setHijos(data || []);
          // Si hay un hijo seleccionado desde props, usarlo; si no, seleccionar el primero
          if (hijoId) {
            setHijoSeleccionadoId(hijoId);
          } else if (data && data.length > 0) {
            setHijoSeleccionadoId(data[0].id);
          }
        } catch (error) {
          console.error("Error al cargar hijos:", error);
          setHijos([]);
        }
      }
    };
    cargarHijos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuarioRol, hijoId]);

  // Actualizar hijo seleccionado cuando cambie hijoId desde props
  useEffect(() => {
    if (hijoId) {
      setHijoSeleccionadoId(hijoId);
    }
  }, [hijoId]);

  const cargarAlertas = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filtroLeida !== null) {
        params.append("leida", filtroLeida.toString());
      }
      if (filtroTipo) {
        params.append("tipo", filtroTipo);
      }
      // Si es padre y hay un hijo seleccionado, usar su ID
      if (usuarioRol === "padre" && hijoSeleccionadoId) {
        params.append("usuario_id", hijoSeleccionadoId);
      }

      const queryString = params.toString();
      const endpoint = `/alertas/mis-alertas${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<Alerta[]>(endpoint);
      setAlertas(data);
    } catch (error: any) {
      console.error("Error al cargar alertas:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las alertas",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const cargarEstadisticas = async () => {
    try {
      const params = new URLSearchParams();
      // Si es padre y hay un hijo seleccionado, usar su ID
      if (usuarioRol === "padre" && hijoSeleccionadoId) {
        params.append("usuario_id", hijoSeleccionadoId);
      }
      const queryString = params.toString();
      const endpoint = `/alertas/estadisticas/resumen${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<EstadisticasAlertas>(endpoint);
      setEstadisticas(data);
    } catch (error: any) {
      console.error("Error al cargar estadísticas:", error);
    }
  };

  useEffect(() => {
    cargarAlertas();
    cargarEstadisticas();
  }, [filtroLeida, filtroTipo, hijoSeleccionadoId]);

  const marcarComoLeida = async (alertaId: string) => {
    try {
      await apiClient.put(`/alertas/${alertaId}/marcar-leida`, {});
      toast({
        title: "Éxito",
        description: "Alerta marcada como leída",
      });
      cargarAlertas();
      cargarEstadisticas();
    } catch (error: any) {
      console.error("Error al marcar alerta como leída:", error);
      toast({
        title: "Error",
        description: "No se pudo marcar la alerta como leída",
        variant: "destructive",
      });
    }
  };

  const marcarTodasComoLeidas = async () => {
    try {
      await apiClient.put("/alertas/marcar-todas-leidas", {});
      toast({
        title: "Éxito",
        description: "Todas las alertas han sido marcadas como leídas",
      });
      cargarAlertas();
      cargarEstadisticas();
    } catch (error: any) {
      console.error("Error al marcar todas las alertas:", error);
      toast({
        title: "Error",
        description: "No se pudieron marcar todas las alertas",
        variant: "destructive",
      });
    }
  };

  const eliminarAlerta = async (alertaId: string) => {
    try {
      await apiClient.delete(`/alertas/${alertaId}`);
      toast({
        title: "Éxito",
        description: "Alerta eliminada exitosamente",
      });
      cargarAlertas();
      cargarEstadisticas();
      setAlertaAEliminar(null);
    } catch (error: any) {
      console.error("Error al eliminar alerta:", error);
      toast({
        title: "Error",
        description: "No se pudo eliminar la alerta",
        variant: "destructive",
      });
    }
  };

  const getTipoIcon = (tipo: string) => {
    switch (tipo) {
      case "exceso_juego":
        return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case "bajo_estudio":
        return <Info className="h-5 w-5 text-blue-500" />;
      case "emocional":
        return <Bell className="h-5 w-5 text-purple-500" />;
      default:
        return <Bell className="h-5 w-5" />;
    }
  };

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case "exceso_juego":
        return "Exceso de Juego";
      case "bajo_estudio":
        return "Bajo Estudio";
      case "emocional":
        return "Emocional";
      default:
        return tipo;
    }
  };

  const getPrioridadBadge = (prioridad: string) => {
    const variants = {
      alta: "destructive",
      media: "default",
      baja: "secondary",
    } as const;

    return (
      <Badge variant={variants[prioridad as keyof typeof variants] || "default"}>
        {prioridad.toUpperCase()}
      </Badge>
    );
  };

  const formatFecha = (fecha: string) => {
    return new Date(fecha).toLocaleDateString("es-ES", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const alertasNoLeidas = alertas.filter((a) => !a.leida).length;

  const crearAlerta = async () => {
    if (!nuevaAlerta.titulo || !nuevaAlerta.mensaje || !nuevaAlerta.usuario_id) {
      toast({
        title: "Error de validación",
        description: "Todos los campos son obligatorios",
        variant: "destructive",
      });
      return;
    }

    try {
      await apiClient.post("/alertas", nuevaAlerta);
      toast({
        title: "Éxito",
        description: "Alerta creada exitosamente",
      });
      setDialogCrearAbierto(false);
      setNuevaAlerta({
        usuario_id: "",
        tipo: "exceso_juego",
        titulo: "",
        mensaje: "",
        prioridad: "media",
      });
      cargarAlertas();
      cargarEstadisticas();
    } catch (error: any) {
      console.error("Error al crear alerta:", error);
      toast({
        title: "Error",
        description: error.message || "No se pudo crear la alerta",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header con botón de crear (solo admin) */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-primary flex items-center gap-2">
            <Bell className="h-8 w-8" />
            Notificaciones
          </h2>
          <p className="text-muted-foreground mt-1">
            {usuarioRol === "padre" && hijoSeleccionadoId
              ? `Alertas de ${hijos.find(h => h.id === hijoSeleccionadoId)?.nombre || "hijo seleccionado"}`
              : "Gestiona tus alertas y notificaciones"}
          </p>
        </div>
        {esAdmin && (
          <Dialog open={dialogCrearAbierto} onOpenChange={setDialogCrearAbierto}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Crear Alerta
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Crear Nueva Alerta</DialogTitle>
                <DialogDescription>
                  Crea una alerta para un usuario específico
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="usuario_id">ID del Usuario</Label>
                  <Input
                    id="usuario_id"
                    value={nuevaAlerta.usuario_id}
                    onChange={(e) =>
                      setNuevaAlerta({ ...nuevaAlerta, usuario_id: e.target.value })
                    }
                    placeholder="ID del usuario que recibirá la alerta"
                  />
                </div>
                <div>
                  <Label htmlFor="tipo">Tipo de Alerta</Label>
                  <Select
                    value={nuevaAlerta.tipo}
                    onValueChange={(value: "exceso_juego" | "bajo_estudio" | "emocional") =>
                      setNuevaAlerta({ ...nuevaAlerta, tipo: value })
                    }
                  >
                    <SelectTrigger id="tipo">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="exceso_juego">Exceso de Juego</SelectItem>
                      <SelectItem value="bajo_estudio">Bajo Estudio</SelectItem>
                      <SelectItem value="emocional">Emocional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="titulo">Título</Label>
                  <Input
                    id="titulo"
                    value={nuevaAlerta.titulo}
                    onChange={(e) =>
                      setNuevaAlerta({ ...nuevaAlerta, titulo: e.target.value })
                    }
                    placeholder="Título de la alerta"
                  />
                </div>
                <div>
                  <Label htmlFor="mensaje">Mensaje</Label>
                  <Textarea
                    id="mensaje"
                    value={nuevaAlerta.mensaje}
                    onChange={(e) =>
                      setNuevaAlerta({ ...nuevaAlerta, mensaje: e.target.value })
                    }
                    placeholder="Mensaje de la alerta"
                    rows={4}
                  />
                </div>
                <div>
                  <Label htmlFor="prioridad">Prioridad</Label>
                  <Select
                    value={nuevaAlerta.prioridad}
                    onValueChange={(value: "baja" | "media" | "alta") =>
                      setNuevaAlerta({ ...nuevaAlerta, prioridad: value })
                    }
                  >
                    <SelectTrigger id="prioridad">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="baja">Baja</SelectItem>
                      <SelectItem value="media">Media</SelectItem>
                      <SelectItem value="alta">Alta</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogCrearAbierto(false)}>
                  Cancelar
                </Button>
                <Button onClick={crearAlerta}>Crear Alerta</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Selector de hijo para padres */}
      {usuarioRol === "padre" && hijos.length > 0 && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Seleccionar Hijo</CardTitle>
            <CardDescription>
              Elige el hijo del cual quieres ver las notificaciones
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={hijoSeleccionadoId || ""}
              onValueChange={(value) => {
                // Limpiar datos anteriores antes de cambiar
                setAlertas([]);
                setEstadisticas(null);
                setHijoSeleccionadoId(value);
                // La recarga se hará automáticamente por el useEffect que depende de hijoSeleccionadoId
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Selecciona un hijo" />
              </SelectTrigger>
              <SelectContent>
                {hijos.map((hijo) => (
                  <SelectItem key={hijo.id} value={hijo.id}>
                    {hijo.nombre} ({hijo.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {usuarioRol === "padre" && (!hijoSeleccionadoId || hijos.length === 0) && (
        <Card className="glass-effect pixel-border">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <p className="text-muted-foreground">
                {hijos.length === 0
                  ? "No tienes hijos asignados. Agrega hijos en la sección 'Mis Hijos' para ver sus notificaciones."
                  : "Selecciona un hijo para ver sus notificaciones"}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Información sobre alertas automáticas */}
      {(usuarioRol !== "padre" || (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0)) && (
      <Card className="glass-effect pixel-border bg-blue-500/10 border-blue-500/20">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-blue-500 mt-0.5" />
            <div>
              <p className="font-medium text-sm mb-1">¿Cómo funcionan las alertas?</p>
              <p className="text-sm text-muted-foreground">
                Las alertas se generan automáticamente cuando registras actividades que superan los límites configurados en tu perfil. 
                También puedes recibir alertas creadas por administradores o el sistema.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Estadísticas */}
      {(usuarioRol !== "padre" || (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0)) && estadisticas && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total de Alertas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">{estadisticas.total}</div>
            </CardContent>
          </Card>
          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                No Leídas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-500">
                {estadisticas.no_leidas}
              </div>
            </CardContent>
          </Card>
          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Alta Prioridad
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-red-500">
                {estadisticas.alta_prioridad}
              </div>
            </CardContent>
          </Card>
          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Por Tipo
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1 text-sm">
                <div>Exceso: {estadisticas.por_tipo.exceso_juego}</div>
                <div>Estudio: {estadisticas.por_tipo.bajo_estudio}</div>
                <div>Emocional: {estadisticas.por_tipo.emocional}</div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filtros y Acciones */}
      {(usuarioRol !== "padre" || (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0)) && (
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary">Filtros y Acciones</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex gap-2">
              <Button
                variant={filtroLeida === null ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroLeida(null)}
              >
                Todas
              </Button>
              <Button
                variant={filtroLeida === false ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroLeida(false)}
              >
                No Leídas ({alertasNoLeidas})
              </Button>
              <Button
                variant={filtroLeida === true ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroLeida(true)}
              >
                Leídas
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
                variant={filtroTipo === "exceso_juego" ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroTipo("exceso_juego")}
              >
                Exceso de Juego
              </Button>
              <Button
                variant={filtroTipo === "bajo_estudio" ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroTipo("bajo_estudio")}
              >
                Bajo Estudio
              </Button>
              <Button
                variant={filtroTipo === "emocional" ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroTipo("emocional")}
              >
                Emocional
              </Button>
            </div>

            {alertasNoLeidas > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={marcarTodasComoLeidas}
                className="ml-auto"
              >
                <CheckCheck className="h-4 w-4 mr-2" />
                Marcar Todas como Leídas
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      )}

      {/* Lista de Alertas */}
      {(usuarioRol !== "padre" || (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0)) && (
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary">Mis Alertas</CardTitle>
          <CardDescription>
            {alertas.length === 0
              ? "No tienes alertas"
              : `${alertas.length} alerta${alertas.length !== 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-muted-foreground">Cargando alertas...</p>
            </div>
          ) : alertas.length === 0 ? (
            <div className="text-center py-8">
              <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No hay alertas para mostrar</p>
            </div>
          ) : (
            <div className="space-y-4">
              {alertas.map((alerta) => (
                <Card
                  key={alerta.id}
                  className={`${
                    !alerta.leida ? "border-primary border-2" : "border-border"
                  } transition-all`}
                >
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          {getTipoIcon(alerta.tipo)}
                          <h3 className="font-semibold text-lg">{alerta.titulo}</h3>
                          {!alerta.leida && (
                            <Badge variant="outline" className="bg-yellow-500/20 text-yellow-500">
                              Nueva
                            </Badge>
                          )}
                          {getPrioridadBadge(alerta.prioridad)}
                          <Badge variant="outline">{getTipoLabel(alerta.tipo)}</Badge>
                        </div>
                        <p className="text-muted-foreground mb-3">{alerta.mensaje}</p>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span>Creada: {formatFecha(alerta.fecha_creacion)}</span>
                          {alerta.fecha_lectura && (
                            <span>Leída: {formatFecha(alerta.fecha_lectura)}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {!alerta.leida && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => marcarComoLeida(alerta.id)}
                          >
                            <CheckCircle2 className="h-4 w-4 mr-2" />
                            Marcar Leída
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setAlertaAEliminar(alerta.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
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

      {/* Dialog de Confirmación de Eliminación */}
      <AlertDialog
        open={alertaAEliminar !== null}
        onOpenChange={() => setAlertaAEliminar(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar alerta?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. La alerta será eliminada permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => alertaAEliminar && eliminarAlerta(alertaAEliminar)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

