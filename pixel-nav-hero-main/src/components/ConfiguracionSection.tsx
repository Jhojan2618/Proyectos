import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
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
  Settings,
  Clock,
  Calendar,
  AlertCircle,
  Plus,
  Trash2,
  Save,
  Gamepad2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Configuracion {
  id: string;
  usuario_id: string;
  limite_diario_horas_juego: number;
  limite_semanal_horas_juego: number;
  horarios_permitidos: Array<{
    dia: string;
    inicio: string;
    fin: string;
  }>;
  alertas_activas: boolean;
  umbral_alerta_juego: number;
  fecha_creacion: string;
  fecha_actualizacion: string;
}

interface HorarioPermitido {
  dia: string;
  inicio: string;
  fin: string;
}

const diasSemana = [
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
  "domingo",
];

export const ConfiguracionSection = ({
  usuarioId,
  usuarioRol,
}: {
  usuarioId: string;
  usuarioRol: string;
}) => {
  const [configuracion, setConfiguracion] = useState<Configuracion | null>(null);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [dialogHorarioAbierto, setDialogHorarioAbierto] = useState(false);
  const [horarioEditando, setHorarioEditando] = useState<HorarioPermitido | null>(null);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    limite_diario_horas_juego: 3,
    limite_semanal_horas_juego: 15,
    alertas_activas: true,
    umbral_alerta_juego: 3,
  });

  const [nuevoHorario, setNuevoHorario] = useState<HorarioPermitido>({
    dia: "lunes",
    inicio: "16:00",
    fin: "18:00",
  });

  const puedeEditar = usuarioRol === "admin" || usuarioRol === "padre" || usuarioRol === "docente";

  const cargarConfiguracion = async () => {
    if (!usuarioId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await apiClient.get<Configuracion>(`/usuarios/${usuarioId}/configuracion`);
      if (data) {
        setConfiguracion(data);
        setFormData({
          limite_diario_horas_juego: data.limite_diario_horas_juego || 3,
          limite_semanal_horas_juego: data.limite_semanal_horas_juego || 15,
          alertas_activas: data.alertas_activas !== undefined ? data.alertas_activas : true,
          umbral_alerta_juego: data.umbral_alerta_juego || 3,
        });
      }
    } catch (error: any) {
      console.error("Error al cargar configuración:", error);
      // Si no existe configuración (404), es normal, usar valores por defecto
      const errorMessage = error.message || "";
      const is404 = errorMessage.includes("404") || 
                    errorMessage.includes("no encontrada") ||
                    errorMessage.includes("not found") ||
                    errorMessage.includes("Configuración no encontrada");
      
      if (is404) {
        // No hay configuración, crear una configuración temporal con valores por defecto
        const configDefault: Configuracion = {
          id: "",
          usuario_id: usuarioId,
          limite_diario_horas_juego: 3,
          limite_semanal_horas_juego: 15,
          horarios_permitidos: [],
          alertas_activas: true,
          umbral_alerta_juego: 3,
          fecha_creacion: new Date().toISOString(),
          fecha_actualizacion: new Date().toISOString(),
        };
        setConfiguracion(configDefault);
        setFormData({
          limite_diario_horas_juego: 3,
          limite_semanal_horas_juego: 15,
          alertas_activas: true,
          umbral_alerta_juego: 3,
        });
      } else {
        // Solo mostrar error si no es un 404
        toast({
          title: "Error",
          description: "No se pudo cargar la configuración",
          variant: "destructive",
        });
        // Aún así, crear configuración por defecto para que el usuario pueda trabajar
        const configDefault: Configuracion = {
          id: "",
          usuario_id: usuarioId,
          limite_diario_horas_juego: 3,
          limite_semanal_horas_juego: 15,
          horarios_permitidos: [],
          alertas_activas: true,
          umbral_alerta_juego: 3,
          fecha_creacion: new Date().toISOString(),
          fecha_actualizacion: new Date().toISOString(),
        };
        setConfiguracion(configDefault);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (usuarioId) {
      cargarConfiguracion();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuarioId]);

  const validarHorario = (horario: HorarioPermitido): string | null => {
    if (horario.inicio >= horario.fin) {
      return "La hora de inicio debe ser anterior a la hora de fin";
    }
    return null;
  };

  const agregarHorario = () => {
    const error = validarHorario(nuevoHorario);
    if (error) {
      toast({
        title: "Error de validación",
        description: error,
        variant: "destructive",
      });
      return;
    }

    // Usar configuracionActual que siempre tiene un valor
    const configActual = configuracion || {
      id: "",
      usuario_id: usuarioId,
      limite_diario_horas_juego: formData.limite_diario_horas_juego,
      limite_semanal_horas_juego: formData.limite_semanal_horas_juego,
      horarios_permitidos: [],
      alertas_activas: formData.alertas_activas,
      umbral_alerta_juego: formData.umbral_alerta_juego,
      fecha_creacion: new Date().toISOString(),
      fecha_actualizacion: new Date().toISOString(),
    };

    const horariosActualizados = [...(configActual.horarios_permitidos || []), { ...nuevoHorario }];
    setConfiguracion({
      ...configActual,
      horarios_permitidos: horariosActualizados,
    });
    
    setNuevoHorario({
      dia: "lunes",
      inicio: "16:00",
      fin: "18:00",
    });
    setDialogHorarioAbierto(false);
  };

  const editarHorario = (index: number) => {
    const configActual = configuracion || {
      id: "",
      usuario_id: usuarioId,
      limite_diario_horas_juego: 3,
      limite_semanal_horas_juego: 15,
      horarios_permitidos: [],
      alertas_activas: true,
      umbral_alerta_juego: 3,
      fecha_creacion: new Date().toISOString(),
      fecha_actualizacion: new Date().toISOString(),
    };
    
    if (!configActual.horarios_permitidos || configActual.horarios_permitidos.length <= index) return;
    const horario = configActual.horarios_permitidos[index];
    if (horario) {
      setHorarioEditando({ ...horario });
      setNuevoHorario({ ...horario });
      setDialogHorarioAbierto(true);
    }
  };

  const actualizarHorario = () => {
    if (horarioEditando === null) return;

    const configActual = configuracion || {
      id: "",
      usuario_id: usuarioId,
      limite_diario_horas_juego: 3,
      limite_semanal_horas_juego: 15,
      horarios_permitidos: [],
      alertas_activas: true,
      umbral_alerta_juego: 3,
      fecha_creacion: new Date().toISOString(),
      fecha_actualizacion: new Date().toISOString(),
    };

    if (!configActual.horarios_permitidos) return;

    const error = validarHorario(nuevoHorario);
    if (error) {
      toast({
        title: "Error de validación",
        description: error,
        variant: "destructive",
      });
      return;
    }

    const index = configActual.horarios_permitidos.findIndex(
      (h) => h.dia === horarioEditando.dia && h.inicio === horarioEditando.inicio
    );

    if (index !== -1) {
      const horariosActualizados = [...configActual.horarios_permitidos];
      horariosActualizados[index] = { ...nuevoHorario };
      setConfiguracion({
        ...configActual,
        horarios_permitidos: horariosActualizados,
      });
    }

    setHorarioEditando(null);
    setNuevoHorario({
      dia: "lunes",
      inicio: "16:00",
      fin: "18:00",
    });
    setDialogHorarioAbierto(false);
  };

  const eliminarHorario = (index: number) => {
    const configActual = configuracion || {
      id: "",
      usuario_id: usuarioId,
      limite_diario_horas_juego: 3,
      limite_semanal_horas_juego: 15,
      horarios_permitidos: [],
      alertas_activas: true,
      umbral_alerta_juego: 3,
      fecha_creacion: new Date().toISOString(),
      fecha_actualizacion: new Date().toISOString(),
    };
    
    if (!configActual.horarios_permitidos) return;
    const horariosActualizados = configActual.horarios_permitidos.filter((_, i) => i !== index);
    setConfiguracion({
      ...configActual,
      horarios_permitidos: horariosActualizados,
    });
  };

  const guardarConfiguracion = async () => {
    // Validaciones
    if (formData.limite_diario_horas_juego > 24) {
      toast({
        title: "Error de validación",
        description: "El límite diario no puede superar 24 horas",
        variant: "destructive",
      });
      return;
    }

    if (formData.limite_semanal_horas_juego > 168) {
      toast({
        title: "Error de validación",
        description: "El límite semanal no puede superar 168 horas",
        variant: "destructive",
      });
      return;
    }

    try {
      setGuardando(true);
      const payload = {
        limite_diario_horas_juego: formData.limite_diario_horas_juego,
        limite_semanal_horas_juego: formData.limite_semanal_horas_juego,
        horarios_permitidos: configuracionActual.horarios_permitidos || [],
        alertas_activas: formData.alertas_activas,
        umbral_alerta_juego: formData.umbral_alerta_juego,
      };

      await apiClient.post(`/usuarios/${usuarioId}/configuracion`, payload);
      toast({
        title: "Éxito",
        description: "Configuración guardada exitosamente",
      });
      cargarConfiguracion();
    } catch (error: any) {
      console.error("Error al guardar configuración:", error);
      toast({
        title: "Error",
        description: error.message || "No se pudo guardar la configuración",
        variant: "destructive",
      });
    } finally {
      setGuardando(false);
    }
  };

  const getDiaLabel = (dia: string) => {
    return dia.charAt(0).toUpperCase() + dia.slice(1);
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
        <p className="text-muted-foreground">Cargando configuración...</p>
      </div>
    );
  }

  // Si no hay configuración después de cargar, usar valores por defecto
  const configuracionActual = configuracion || {
    id: "",
    usuario_id: usuarioId,
    limite_diario_horas_juego: 3,
    limite_semanal_horas_juego: 15,
    horarios_permitidos: [],
    alertas_activas: true,
    umbral_alerta_juego: 3,
    fecha_creacion: new Date().toISOString(),
    fecha_actualizacion: new Date().toISOString(),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-primary flex items-center gap-2">
          <Settings className="h-8 w-8" />
          Configuración
        </h2>
        <p className="text-muted-foreground mt-1">
          Configura límites y horarios permitidos para el uso de videojuegos
        </p>
      </div>

      {/* Límites de Horas */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Límites de Horas de Juego
          </CardTitle>
          <CardDescription>
            Establece los límites máximos de horas de juego
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="limite_diario">
                Límite Diario (horas/día)
              </Label>
              <Input
                id="limite_diario"
                type="number"
                min="0"
                max="24"
                value={formData.limite_diario_horas_juego}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    limite_diario_horas_juego: parseInt(e.target.value) || 0,
                  })
                }
                disabled={!puedeEditar}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Máximo 24 horas por día
              </p>
            </div>
            <div>
              <Label htmlFor="limite_semanal">
                Límite Semanal (horas/semana)
              </Label>
              <Input
                id="limite_semanal"
                type="number"
                min="0"
                max="168"
                value={formData.limite_semanal_horas_juego}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    limite_semanal_horas_juego: parseInt(e.target.value) || 0,
                  })
                }
                disabled={!puedeEditar}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Máximo 168 horas por semana
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Configuración de Alertas */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Configuración de Alertas
          </CardTitle>
          <CardDescription>
            Controla cuándo recibir alertas por exceso de juego
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="alertas_activas">Alertas Activas</Label>
              <p className="text-sm text-muted-foreground">
                Recibir notificaciones cuando se excedan los límites
              </p>
            </div>
            <Switch
              id="alertas_activas"
              checked={formData.alertas_activas}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, alertas_activas: checked })
              }
              disabled={!puedeEditar}
            />
          </div>
          {formData.alertas_activas && (
            <div>
              <Label htmlFor="umbral_alerta">
                Umbral de Alerta (horas)
              </Label>
              <Input
                id="umbral_alerta"
                type="number"
                min="1"
                max="24"
                value={formData.umbral_alerta_juego}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    umbral_alerta_juego: parseInt(e.target.value) || 1,
                  })
                }
                disabled={!puedeEditar}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Se enviará una alerta cuando se superen estas horas de juego en un día
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Horarios Permitidos */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-primary flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Horarios Permitidos
              </CardTitle>
              <CardDescription>
                Define los horarios en los que se permite jugar
              </CardDescription>
            </div>
            {puedeEditar && (
              <Dialog
                open={dialogHorarioAbierto}
                onOpenChange={(open) => {
                  setDialogHorarioAbierto(open);
                  if (!open) {
                    setHorarioEditando(null);
                    setNuevoHorario({
                      dia: "lunes",
                      inicio: "16:00",
                      fin: "18:00",
                    });
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar Horario
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {horarioEditando ? "Editar Horario" : "Nuevo Horario"}
                    </DialogTitle>
                    <DialogDescription>
                      Define el día y el rango de horas permitidas
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div>
                      <Label htmlFor="dia">Día de la Semana</Label>
                      <Select
                        value={nuevoHorario.dia}
                        onValueChange={(value) =>
                          setNuevoHorario({ ...nuevoHorario, dia: value })
                        }
                      >
                        <SelectTrigger id="dia">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {diasSemana.map((dia) => (
                            <SelectItem key={dia} value={dia}>
                              {getDiaLabel(dia)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="inicio">Hora de Inicio</Label>
                        <Input
                          id="inicio"
                          type="time"
                          value={nuevoHorario.inicio}
                          onChange={(e) =>
                            setNuevoHorario({ ...nuevoHorario, inicio: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <Label htmlFor="fin">Hora de Fin</Label>
                        <Input
                          id="fin"
                          type="time"
                          value={nuevoHorario.fin}
                          onChange={(e) =>
                            setNuevoHorario({ ...nuevoHorario, fin: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDialogHorarioAbierto(false);
                        setHorarioEditando(null);
                      }}
                    >
                      Cancelar
                    </Button>
                    <Button
                      onClick={horarioEditando ? actualizarHorario : agregarHorario}
                    >
                      {horarioEditando ? "Actualizar" : "Agregar"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {(!configuracionActual.horarios_permitidos || configuracionActual.horarios_permitidos.length === 0) ? (
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No hay horarios configurados</p>
              {puedeEditar && (
                <p className="text-sm mt-2">Agrega un horario para comenzar</p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {configuracionActual.horarios_permitidos.map((horario, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-4 border rounded-md"
                >
                  <div className="flex items-center gap-4">
                    <Badge variant="outline" className="min-w-[100px]">
                      {getDiaLabel(horario.dia)}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">
                        {horario.inicio} - {horario.fin}
                      </span>
                    </div>
                  </div>
                  {puedeEditar && (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => editarHorario(index)}
                      >
                        Editar
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => eliminarHorario(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Botón Guardar */}
      {puedeEditar && (
        <div className="flex justify-end">
          <Button onClick={guardarConfiguracion} disabled={guardando} size="lg">
            <Save className="h-4 w-4 mr-2" />
            {guardando ? "Guardando..." : "Guardar Configuración"}
          </Button>
        </div>
      )}

      {!puedeEditar && (
        <Card className="glass-effect pixel-border border-yellow-500/50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-yellow-500">
              <AlertCircle className="h-5 w-5" />
              <p className="font-medium">
                Solo los padres, docentes y administradores pueden editar la configuración
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

