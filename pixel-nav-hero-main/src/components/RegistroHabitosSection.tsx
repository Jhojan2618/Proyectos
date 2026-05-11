import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calendar,
  Clock,
  Gamepad2,
  BookOpen,
  Plus,
  Calendar as CalendarIcon,
  Smile,
  FileText,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface RegistroActividad {
  id: string;
  usuario_id: string;
  fecha: string;
  horas_juego: number;
  horas_estudio: number;
  estado_emocional?: string;
  notas?: string;
  fecha_creacion: string;
}

interface NuevoRegistro {
  fecha: string;
  horas_juego: number;
  horas_estudio: number;
  estado_emocional?: string;
  notas?: string;
}

const estadosEmocionales = [
  "feliz",
  "triste",
  "estresado",
  "ansioso",
  "tranquilo",
  "motivado",
  "cansado",
  "energético",
];

export const RegistroHabitosSection = ({ usuarioId }: { usuarioId: string }) => {
  const [registros, setRegistros] = useState<RegistroActividad[]>([]);
  const [loading, setLoading] = useState(true);
  const [creando, setCreando] = useState(false);
  const [dialogAbierto, setDialogAbierto] = useState(false);
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorCritico, setErrorCritico] = useState<string | null>(null);
  const { toast } = useToast();

  const [nuevoRegistro, setNuevoRegistro] = useState<NuevoRegistro>({
    fecha: new Date().toISOString().split("T")[0],
    horas_juego: 0,
    horas_estudio: 0,
    estado_emocional: undefined,
    notas: undefined,
  });

  const cargarRegistros = async () => {
    if (!usuarioId || usuarioId.trim() === "") {
      console.warn("⚠️ No hay usuarioId para cargar registros");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (fechaInicio) {
        params.append("fecha_inicio", new Date(fechaInicio).toISOString());
      }
      if (fechaFin) {
        // Agregar tiempo al final del día
        const fechaFinCompleta = new Date(fechaFin);
        fechaFinCompleta.setHours(23, 59, 59, 999);
        params.append("fecha_fin", fechaFinCompleta.toISOString());
      }

      const queryString = params.toString();
      const endpoint = `/usuarios/${usuarioId}/registros${queryString ? `?${queryString}` : ""}`;
      console.log("📥 Cargando registros desde:", endpoint);
      const data = await apiClient.get<RegistroActividad[]>(endpoint);
      console.log("✅ Registros cargados:", data);
      setRegistros(data || []);
    } catch (error: any) {
      console.error("❌ Error al cargar registros:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los registros",
        variant: "destructive",
      });
      setRegistros([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (usuarioId) {
      cargarRegistros();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuarioId, fechaInicio, fechaFin]);

  const validarRegistro = (): string | null => {
    const horasJuego = Number(nuevoRegistro.horas_juego) || 0;
    const horasEstudio = Number(nuevoRegistro.horas_estudio) || 0;
    const total = horasJuego + horasEstudio;
    
    if (total > 24) {
      return "El total de horas no puede superar 24 horas";
    }
    if (horasJuego < 0 || horasEstudio < 0) {
      return "Las horas no pueden ser negativas";
    }
    if (horasJuego > 24 || horasEstudio > 24) {
      return "Las horas individuales no pueden exceder 24";
    }
    if (!nuevoRegistro.fecha || nuevoRegistro.fecha.trim() === "") {
      return "Debes seleccionar una fecha";
    }
    return null;
  };

  const crearRegistro = async () => {
    console.log("🚀 Iniciando creación de registro...");
    console.log("👤 UsuarioId:", usuarioId);
    console.log("📝 Nuevo registro:", nuevoRegistro);
    
    try {
      setError(null);
      setErrorCritico(null);
      
      // Validar que haya usuarioId
      if (!usuarioId || usuarioId.trim() === "") {
        const mensaje = "ID de usuario no válido. Por favor, recarga la página.";
        console.error("❌", mensaje);
        setError(mensaje);
        toast({
          title: "Error",
          description: mensaje,
          variant: "destructive",
        });
        return;
      }
      
      // Validar registro
      const errorValidacion = validarRegistro();
      if (errorValidacion) {
        console.warn("⚠️ Error de validación:", errorValidacion);
        setError(errorValidacion);
        toast({
          title: "Error de validación",
          description: errorValidacion,
          variant: "destructive",
        });
        return;
      }

      setCreando(true);
      
      // Validar que la fecha sea válida
      if (!nuevoRegistro.fecha || nuevoRegistro.fecha.trim() === "") {
        const mensaje = "Debes seleccionar una fecha";
        setError(mensaje);
        toast({
          title: "Error de validación",
          description: mensaje,
          variant: "destructive",
        });
        setCreando(false);
        return;
      }

      // Crear fecha en formato correcto para el backend (ISO 8601)
      // El backend espera un datetime, así que creamos la fecha a mediodía UTC
      // para evitar problemas de zona horaria
      let fechaDate: Date;
      try {
        fechaDate = new Date(nuevoRegistro.fecha + "T12:00:00.000Z");
        if (isNaN(fechaDate.getTime())) {
          throw new Error("Fecha inválida");
        }
      } catch (e) {
        const mensaje = "Fecha inválida. Por favor, selecciona una fecha válida.";
        setError(mensaje);
        toast({
          title: "Error de validación",
          description: mensaje,
          variant: "destructive",
        });
        setCreando(false);
        return;
      }

      // Asegurar que la fecha esté en formato ISO 8601
      const fechaISO = fechaDate.toISOString();

      // Validar que las horas sean números válidos
      const horasJuego = Number(nuevoRegistro.horas_juego) || 0;
      const horasEstudio = Number(nuevoRegistro.horas_estudio) || 0;
      
      if (isNaN(horasJuego) || isNaN(horasEstudio)) {
        const mensaje = "Las horas deben ser números válidos";
        setError(mensaje);
        toast({
          title: "Error de validación",
          description: mensaje,
          variant: "destructive",
        });
        setCreando(false);
        return;
      }

      // Validar que al menos una hora sea mayor a 0
      if (horasJuego === 0 && horasEstudio === 0) {
        const mensaje = "Debes registrar al menos una hora de juego o estudio";
        setError(mensaje);
        toast({
          title: "Error de validación",
          description: mensaje,
          variant: "destructive",
        });
        setCreando(false);
        return;
      }

      const payload: any = {
        fecha: fechaISO,
        horas_juego: horasJuego,
        horas_estudio: horasEstudio,
      };

      // Agregar estado emocional (incluyendo "ninguno" si se seleccionó)
      if (nuevoRegistro.estado_emocional && nuevoRegistro.estado_emocional.trim()) {
        // Si es "ninguno", enviarlo como tal para que aparezca en las estadísticas
        payload.estado_emocional = nuevoRegistro.estado_emocional.trim();
      }
      if (nuevoRegistro.notas && nuevoRegistro.notas.trim()) {
        payload.notas = nuevoRegistro.notas.trim();
      }

      // Llamar al API
      console.log("📤 Enviando payload:", payload);
      console.log("📤 Endpoint:", `/usuarios/${usuarioId}/registros`);
      
      const response = await apiClient.post(`/usuarios/${usuarioId}/registros`, payload);
      
      console.log("✅ Respuesta del servidor:", response);
      
      toast({
        title: "Éxito",
        description: "Registro creado exitosamente",
      });
      
      // Cerrar diálogo
      setDialogAbierto(false);
      
      // Resetear formulario
      setNuevoRegistro({
        fecha: new Date().toISOString().split("T")[0],
        horas_juego: 0,
        horas_estudio: 0,
        estado_emocional: undefined,
        notas: undefined,
      });
      
      // Recargar registros
      await cargarRegistros();
    } catch (error: any) {
      console.error("Error al crear registro:", error);
      
      // Prevenir que el error cause que la pantalla se ponga en blanco
      try {
        // Manejar diferentes tipos de errores
        let mensaje = "No se pudo crear el registro";
        
        if (error?.data?.detail) {
          mensaje = error.data.detail;
        } else if (error?.data?.message) {
          mensaje = error.data.message;
        } else if (error?.message) {
          const errorMessage = String(error.message);
          if (errorMessage.includes("Ya existe un registro") || errorMessage.includes("ya existe")) {
            mensaje = "Ya existe un registro para esta fecha. Solo se permite un registro por día.";
          } else if (errorMessage.includes("403") || errorMessage.includes("Forbidden")) {
            mensaje = "No tienes permisos para crear este registro";
          } else if (errorMessage.includes("400") || errorMessage.includes("Bad Request")) {
            mensaje = "Datos inválidos. Verifica los campos.";
          } else if (errorMessage.includes("total de horas") || errorMessage.includes("superar 24")) {
            mensaje = "El total de horas no puede superar 24 horas";
          } else if (errorMessage.includes("422") || errorMessage.includes("Validation")) {
            mensaje = "Error de validación. Verifica que todos los campos sean correctos.";
          } else {
            mensaje = errorMessage.length > 100 ? "Error al crear el registro. Por favor, intenta nuevamente." : errorMessage;
          }
        } else if (error?.status === 400) {
          mensaje = "Datos inválidos. Verifica los campos.";
        } else if (error?.status === 403) {
          mensaje = "No tienes permisos para crear este registro";
        } else if (error?.status === 422) {
          mensaje = "Error de validación. Verifica que todos los campos sean correctos.";
        }
        
        setError(mensaje);
        toast({
          title: "Error",
          description: mensaje,
          variant: "destructive",
        });
      } catch (innerError) {
        // Si hay un error al manejar el error, mostrar mensaje genérico
        console.error("Error al manejar error:", innerError);
        const mensajeCritico = "Error crítico. Por favor, recarga la página.";
        setErrorCritico(mensajeCritico);
        toast({
          title: "Error Crítico",
          description: mensajeCritico,
          variant: "destructive",
        });
      }
    } finally {
      setCreando(false);
    }
  };

  const formatFecha = (fecha: string) => {
    return new Date(fecha).toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const totalHoras = (nuevoRegistro.horas_juego || 0) + (nuevoRegistro.horas_estudio || 0);
  const horasRestantes = 24 - totalHoras;

  // Si hay un error crítico, mostrar mensaje de error
  if (errorCritico) {
    return (
      <div className="space-y-6">
        <Card className="glass-effect pixel-border border-red-500">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <p className="text-red-500 font-medium mb-4">{errorCritico}</p>
              <Button onClick={() => {
                setErrorCritico(null);
                window.location.reload();
              }}>
                Recargar Página
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header y Botón de Crear */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-primary">Registro de Hábitos</h2>
          <p className="text-muted-foreground mt-1">
            Registra tus horas diarias de estudio y juego
          </p>
        </div>
        <Button 
          onClick={() => {
            console.log("🖱️ Botón Nuevo Registro clickeado");
            setDialogAbierto(true);
            setError(null);
          }}
        >
          <Plus className="h-4 w-4 mr-2" />
          Nuevo Registro
        </Button>
        
        <Dialog 
          open={dialogAbierto} 
          onOpenChange={(open) => {
            console.log("🔄 Dialog onOpenChange:", open);
            setDialogAbierto(open);
            if (!open) {
              setError(null);
              // Resetear formulario al cerrar
              setNuevoRegistro({
                fecha: new Date().toISOString().split("T")[0],
                horas_juego: 0,
                horas_estudio: 0,
                estado_emocional: undefined,
                notas: undefined,
              });
            }
          }}
        >
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Nuevo Registro de Actividad</DialogTitle>
              <DialogDescription>
                Registra tus horas de estudio y juego del día
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {/* Fecha */}
              <div>
                <Label htmlFor="fecha">Fecha</Label>
                <Input
                  id="fecha"
                  type="date"
                  value={nuevoRegistro.fecha}
                  onChange={(e) =>
                    setNuevoRegistro({ ...nuevoRegistro, fecha: e.target.value })
                  }
                  max={new Date().toISOString().split("T")[0]}
                />
              </div>

              {/* Horas de Juego */}
              <div>
                <Label htmlFor="horas_juego" className="flex items-center gap-2">
                  <Gamepad2 className="h-4 w-4" />
                  Horas de Juego
                </Label>
                <Input
                  id="horas_juego"
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  value={nuevoRegistro.horas_juego || ""}
                  onChange={(e) =>
                    setNuevoRegistro({
                      ...nuevoRegistro,
                      horas_juego: parseFloat(e.target.value) || 0,
                    })
                  }
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Máximo 24 horas
                </p>
              </div>

              {/* Horas de Estudio */}
              <div>
                <Label htmlFor="horas_estudio" className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4" />
                  Horas de Estudio
                </Label>
                <Input
                  id="horas_estudio"
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  value={nuevoRegistro.horas_estudio || ""}
                  onChange={(e) =>
                    setNuevoRegistro({
                      ...nuevoRegistro,
                      horas_estudio: parseFloat(e.target.value) || 0,
                    })
                  }
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Máximo 24 horas
                </p>
              </div>

              {/* Total y Restante */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-md">
                <div>
                  <p className="text-sm text-muted-foreground">Total de horas</p>
                  <p className="text-2xl font-bold">
                    {totalHoras.toFixed(1)}h
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Horas restantes</p>
                  <p
                    className={`text-2xl font-bold ${
                      horasRestantes < 0
                        ? "text-red-500"
                        : horasRestantes < 4
                        ? "text-yellow-500"
                        : "text-green-500"
                    }`}
                  >
                    {horasRestantes.toFixed(1)}h
                  </p>
                </div>
              </div>

              {/* Estado Emocional */}
              <div>
                <Label htmlFor="estado_emocional" className="flex items-center gap-2">
                  <Smile className="h-4 w-4" />
                  Estado Emocional (Opcional)
                </Label>
                <Select
                  value={nuevoRegistro.estado_emocional === "ninguno" || !nuevoRegistro.estado_emocional ? "none" : nuevoRegistro.estado_emocional}
                  onValueChange={(value) =>
                    setNuevoRegistro({
                      ...nuevoRegistro,
                      estado_emocional: value === "none" ? "ninguno" : value,
                    })
                  }
                >
                  <SelectTrigger id="estado_emocional">
                    <SelectValue placeholder="Selecciona un estado emocional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Ninguno</SelectItem>
                    {estadosEmocionales.map((estado) => (
                      <SelectItem key={estado} value={estado}>
                        {estado.charAt(0).toUpperCase() + estado.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Notas */}
              <div>
                <Label htmlFor="notas" className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Notas (Opcional)
                </Label>
                <Textarea
                  id="notas"
                  placeholder="Agrega notas sobre tu día..."
                  value={nuevoRegistro.notas || ""}
                  onChange={(e) =>
                    setNuevoRegistro({ ...nuevoRegistro, notas: e.target.value })
                  }
                  maxLength={500}
                  rows={3}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {(nuevoRegistro.notas?.length || 0)}/500 caracteres
                </p>
              </div>

              {/* Alerta de validación */}
              {totalHoras > 24 && (
                <div className="p-3 bg-red-500/20 border border-red-500 rounded-md">
                  <p className="text-sm text-red-500">
                    ⚠️ El total de horas no puede superar 24 horas
                  </p>
                </div>
              )}
              
              {/* Mostrar error si existe */}
              {error && (
                <div className="p-3 bg-red-500/20 border border-red-500 rounded-md">
                  <p className="text-sm text-red-500">
                    ⚠️ {error}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button 
                variant="outline" 
                onClick={() => {
                  setDialogAbierto(false);
                  setError(null);
                }}
                disabled={creando}
              >
                Cancelar
              </Button>
              <Button 
                onClick={crearRegistro} 
                disabled={creando || totalHoras > 24}
              >
                {creando ? "Creando..." : "Crear Registro"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filtros */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="fecha_inicio">Fecha Inicio</Label>
              <Input
                id="fecha_inicio"
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="fecha_fin">Fecha Fin</Label>
              <Input
                id="fecha_fin"
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
              />
            </div>
          </div>
          {(fechaInicio || fechaFin) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFechaInicio("");
                setFechaFin("");
              }}
              className="mt-4"
            >
              Limpiar Filtros
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Lista de Registros */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary">Registros de Actividad</CardTitle>
          <CardDescription>
            {registros.length === 0
              ? "No hay registros"
              : `${registros.length} registro${registros.length !== 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-muted-foreground">Cargando registros...</p>
            </div>
          ) : registros.length === 0 ? (
            <div className="text-center py-12">
              <CalendarIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No hay registros para mostrar</p>
              <p className="text-sm text-muted-foreground mt-2">
                Crea tu primer registro de actividad
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead className="text-center">
                      <Gamepad2 className="h-4 w-4 inline mr-1" />
                      Juego
                    </TableHead>
                    <TableHead className="text-center">
                      <BookOpen className="h-4 w-4 inline mr-1" />
                      Estudio
                    </TableHead>
                    <TableHead className="text-center">Total</TableHead>
                    <TableHead>Estado Emocional</TableHead>
                    <TableHead>Notas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registros.map((registro) => (
                    <TableRow key={registro.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {formatFecha(registro.fecha)}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="bg-orange-500/20">
                          {registro.horas_juego.toFixed(1)}h
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="bg-blue-500/20">
                          {registro.horas_estudio.toFixed(1)}h
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-semibold">
                        {(registro.horas_juego + registro.horas_estudio).toFixed(1)}h
                      </TableCell>
                      <TableCell>
                        {registro.estado_emocional ? (
                          <Badge variant={registro.estado_emocional === "ninguno" ? "outline" : "secondary"}>
                            {registro.estado_emocional === "ninguno" 
                              ? "Sin estado" 
                              : registro.estado_emocional.charAt(0).toUpperCase() +
                                registro.estado_emocional.slice(1)}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {registro.notas ? (
                          <p className="text-sm text-muted-foreground max-w-xs truncate">
                            {registro.notas}
                          </p>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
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

