import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Calendar, TrendingUp, Clock, BookOpen, Gamepad2, AlertCircle, RefreshCw, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface EstadisticasResumen {
  total_registros: number;
  periodo_analizado?: {
    inicio: string;
    fin: string;
    dias: number;
  };
  horas_totales: {
    juego: number;
    estudio: number;
    total: number;
  };
  promedios_diarios: {
    juego: number;
    estudio: number;
  };
  maximos: {
    juego: {
      horas: number;
      fecha: string;
    };
    estudio: {
      horas: number;
      fecha: string;
    };
  };
  minimos: {
    juego: {
      horas: number;
      fecha: string;
    };
    estudio: {
      horas: number;
      fecha: string;
    };
  };
  balance: {
    dias_con_buen_balance: number;
    porcentaje: number;
    evaluacion: string;
  };
  tendencias_semanales: Array<{
    semana: number;
    promedio_juego: number;
    promedio_estudio: number;
    total_dias: number;
  }>;
  estados_emocionales: Record<string, number>;
  recomendaciones: string[];
  mensaje?: string;
}

interface Reporte {
  id: string;
  usuario_id: string;
  periodo: string;
  fecha_inicio: string;
  fecha_fin: string;
  datos: EstadisticasResumen;
  fecha_generacion: string;
}

const COLORS = ["#E8B44D", "#4A90E2", "#50C878", "#FF6B6B", "#9B59B6"];

interface OverviewSectionProps {
  usuarioId?: string | null;
  usuarioRol?: string;
}

export const OverviewSection = ({ usuarioId, usuarioRol }: OverviewSectionProps = {}) => {
  const [estadisticas, setEstadisticas] = useState<EstadisticasResumen | null>(null);
  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [loading, setLoading] = useState(true);
  const [dias, setDias] = useState(30);
  const [generandoReporte, setGenerandoReporte] = useState(false);
  const [periodoReporte, setPeriodoReporte] = useState<"semanal" | "mensual" | "anual">("semanal");
  const [hijos, setHijos] = useState<any[]>([]);
  const [hijoSeleccionadoId, setHijoSeleccionadoId] = useState<string | null>(usuarioId || null);
  const [estudiantes, setEstudiantes] = useState<any[]>([]);
  const [estudianteSeleccionadoId, setEstudianteSeleccionadoId] = useState<string | null>(usuarioId || null);
  const [busquedaEstudiante, setBusquedaEstudiante] = useState("");
  const [cargandoEstudiantes, setCargandoEstudiantes] = useState(false);
  const { toast } = useToast();

  // Actualizar hijo/estudiante seleccionado cuando cambie usuarioId desde props
  useEffect(() => {
    if (usuarioId) {
      if (usuarioRol === "padre") {
        setHijoSeleccionadoId(usuarioId);
      } else if (usuarioRol === "docente") {
        setEstudianteSeleccionadoId(usuarioId);
      }
    }
  }, [usuarioId, usuarioRol]);

  // Cargar hijos si es padre
  useEffect(() => {
    const cargarHijos = async () => {
      if (usuarioRol === "padre") {
        try {
          const data = await apiClient.get<any[]>("/usuarios/mis-hijos");
          setHijos(data || []);
          // Si hay un hijo seleccionado desde props, usarlo; si no, seleccionar el primero
          if (usuarioId) {
            setHijoSeleccionadoId(usuarioId);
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
  }, [usuarioRol, usuarioId]);

  // Cargar estudiantes si es docente
  const cargarEstudiantes = async (busquedaParam?: string) => {
    if (usuarioRol !== "docente") return;
    
    try {
      setCargandoEstudiantes(true);
      const params = new URLSearchParams();
      if (busquedaParam && busquedaParam.trim()) {
        params.append("busqueda", busquedaParam.trim());
      }
      
      const queryString = params.toString();
      const endpoint = `/usuarios/estudiantes${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<any[]>(endpoint);
      setEstudiantes(data || []);
      
      // Si hay un estudiante seleccionado desde props, usarlo; si no, seleccionar el primero si hay resultados
      if (usuarioId) {
        setEstudianteSeleccionadoId(usuarioId);
      } else if (data && data.length > 0 && !estudianteSeleccionadoId) {
        setEstudianteSeleccionadoId(data[0].id);
      }
    } catch (error) {
      console.error("Error al cargar estudiantes:", error);
      setEstudiantes([]);
      toast({
        title: "Error",
        description: "No se pudieron cargar los estudiantes",
        variant: "destructive",
      });
    } finally {
      setCargandoEstudiantes(false);
    }
  };

  // Cargar estudiantes al montar si es docente
  useEffect(() => {
    if (usuarioRol === "docente") {
      cargarEstudiantes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuarioRol]);

  const cargarEstadisticas = async (diasParam: number = 30) => {
    try {
      setLoading(true);
      console.log(`📊 Cargando estadísticas para ${diasParam} días...`);
      
      // Determinar el usuario objetivo
      let targetUsuarioId: string | undefined = undefined;
      if (usuarioRol === "padre" && hijoSeleccionadoId) {
        targetUsuarioId = hijoSeleccionadoId;
      } else if (usuarioRol === "docente" && estudianteSeleccionadoId) {
        targetUsuarioId = estudianteSeleccionadoId;
      }
      
      const params = new URLSearchParams();
      params.append("dias", diasParam.toString());
      if (targetUsuarioId) {
        params.append("usuario_id", targetUsuarioId);
      }
      
      const data = await apiClient.get<EstadisticasResumen>(
        `/reportes/estadisticas/resumen?${params.toString()}`
      );
      console.log("✅ Estadísticas recibidas:", data);
      // Asegurar que siempre tenemos un objeto válido
      if (data) {
        setEstadisticas(data);
        console.log(`📈 Total de registros encontrados: ${data.total_registros || 0}`);
      } else {
        // Si no hay datos, crear objeto con mensaje
        setEstadisticas({
          total_registros: 0,
          mensaje: "No hay datos disponibles para este período",
          horas_totales: { juego: 0, estudio: 0, total: 0 },
          promedios_diarios: { juego: 0, estudio: 0 },
          maximos: {
            juego: { horas: 0, fecha: new Date().toISOString() },
            estudio: { horas: 0, fecha: new Date().toISOString() },
          },
          minimos: {
            juego: { horas: 0, fecha: new Date().toISOString() },
            estudio: { horas: 0, fecha: new Date().toISOString() },
          },
          balance: {
            dias_con_buen_balance: 0,
            porcentaje: 0,
            evaluacion: "Sin datos",
          },
          tendencias_semanales: [],
          estados_emocionales: {},
          recomendaciones: [],
        });
      }
    } catch (error: any) {
      console.error("Error al cargar estadísticas:", error);
      // Crear objeto de error para mostrar mensaje
      const errorMessage = error.message || "No se pudieron cargar las estadísticas";
      setEstadisticas({
        total_registros: 0,
        mensaje: errorMessage,
        horas_totales: { juego: 0, estudio: 0, total: 0 },
        promedios_diarios: { juego: 0, estudio: 0 },
        maximos: {
          juego: { horas: 0, fecha: new Date().toISOString() },
          estudio: { horas: 0, fecha: new Date().toISOString() },
        },
        minimos: {
          juego: { horas: 0, fecha: new Date().toISOString() },
          estudio: { horas: 0, fecha: new Date().toISOString() },
        },
        balance: {
          dias_con_buen_balance: 0,
          porcentaje: 0,
          evaluacion: "Sin datos",
        },
        tendencias_semanales: [],
        estados_emocionales: {},
        recomendaciones: [],
      });
      // Solo mostrar toast si no es un error esperado (como "no hay datos")
      if (!errorMessage.includes("No hay datos") && !errorMessage.includes("404")) {
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const cargarReportes = async () => {
    try {
      const data = await apiClient.get<Reporte[]>("/reportes/mis-reportes");
      setReportes(data);
    } catch (error: any) {
      console.error("Error al cargar reportes:", error);
    }
  };

  useEffect(() => {
    // Si es padre y no hay hijo seleccionado, no cargar estadísticas
    if (usuarioRol === "padre" && !hijoSeleccionadoId) {
      return;
    }
    
    // Si es docente y no hay estudiante seleccionado, no cargar estadísticas
    if (usuarioRol === "docente" && !estudianteSeleccionadoId) {
      return;
    }
    
    console.log("📊 Cargando estadísticas iniciales...");
    const targetId = usuarioRol === "padre" ? hijoSeleccionadoId : usuarioRol === "docente" ? estudianteSeleccionadoId : "usuario actual";
    console.log(`👤 Usuario objetivo: ${targetId}`);
    cargarEstadisticas(dias);
    if (usuarioRol !== "padre" && usuarioRol !== "docente") {
      cargarReportes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dias, hijoSeleccionadoId, estudianteSeleccionadoId, usuarioRol]);

  // Recargar estadísticas cuando el componente se vuelve visible (cuando el usuario cambia a Overview)
  useEffect(() => {
    // Recargar cuando el componente se monta
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        console.log("👁️ Página visible, recargando estadísticas...");
        cargarEstadisticas(dias);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    
    // También recargar periódicamente cada 60 segundos
    const interval = setInterval(() => {
      console.log("🔄 Recarga automática de estadísticas...");
      cargarEstadisticas(dias);
    }, 60000); // Recargar cada 60 segundos

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dias]);

  const generarReporte = async () => {
    try {
      setGenerandoReporte(true);
      await apiClient.post("/reportes/generar", {
        periodo: periodoReporte,
      });
      toast({
        title: "Éxito",
        description: "Reporte generado exitosamente",
      });
      cargarReportes();
      cargarEstadisticas(dias);
    } catch (error: any) {
      console.error("Error al generar reporte:", error);
      toast({
        title: "Error",
        description: "No se pudo generar el reporte",
        variant: "destructive",
      });
    } finally {
      setGenerandoReporte(false);
    }
  };

  const prepararDatosGrafico = () => {
    if (!estadisticas?.tendencias_semanales) return [];
    return estadisticas.tendencias_semanales.map((tendencia) => ({
      semana: `Sem ${tendencia.semana}`,
      juego: Number(tendencia.promedio_juego.toFixed(1)),
      estudio: Number(tendencia.promedio_estudio.toFixed(1)),
    }));
  };

  const prepararDatosEstadosEmocionales = () => {
    if (!estadisticas?.estados_emocionales) return [];
    // Incluir todos los estados con valor > 0 (incluyendo "ninguno" si tiene registros)
    const datos = Object.entries(estadisticas.estados_emocionales)
      .filter(([_, value]) => value > 0) // Solo incluir estados con valor > 0
      .map(([name, value]) => ({
        name: name === "ninguno" ? "Sin estado" : name.charAt(0).toUpperCase() + name.slice(1),
        value,
      }))
      .sort((a, b) => b.value - a.value); // Ordenar por valor descendente
    return datos;
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
        <p className="text-muted-foreground">Cargando estadísticas...</p>
      </div>
    );
  }

  // Si no hay estadísticas o realmente no hay datos, mostrar mensaje pero permitir controles
  // Solo considerar sin datos si realmente no hay registros Y no hay horas totales
  const sinDatos = !estadisticas || (estadisticas.total_registros === 0 && (!estadisticas.horas_totales || (estadisticas.horas_totales.juego === 0 && estadisticas.horas_totales.estudio === 0)));

  const datosGrafico = prepararDatosGrafico();
  const datosEmocionales = prepararDatosEstadosEmocionales();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-primary flex items-center gap-2">
          <TrendingUp className="h-8 w-8" />
          Overview
        </h2>
        <p className="text-muted-foreground mt-1">
          {usuarioRol === "padre" && hijoSeleccionadoId
            ? `Resumen de actividad de ${hijos.find(h => h.id === hijoSeleccionadoId)?.nombre || "hijo seleccionado"}`
            : usuarioRol === "docente" && estudianteSeleccionadoId
            ? `Resumen de actividad de ${estudiantes.find(e => e.id === estudianteSeleccionadoId)?.nombre || "estudiante seleccionado"}`
            : "Resumen de tu actividad y estadísticas"}
        </p>
      </div>

      {/* Selector de hijo para padres */}
      {usuarioRol === "padre" && hijos.length > 0 && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Seleccionar Hijo</CardTitle>
            <CardDescription>
              Elige el hijo del cual quieres ver el overview
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={hijoSeleccionadoId || ""}
              onValueChange={(value) => {
                // Limpiar estadísticas anteriores antes de cambiar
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
            {hijos.length === 0 && (
              <p className="text-sm text-muted-foreground mt-2">
                No tienes hijos asignados. Agrega hijos en la sección "Mis Hijos"
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Selector de estudiante para docentes */}
      {usuarioRol === "docente" && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Seleccionar Estudiante</CardTitle>
            <CardDescription>
              Busca y selecciona un estudiante para ver su overview
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder="Buscar estudiante por nombre o email..."
                  value={busquedaEstudiante}
                  onChange={(e) => {
                    setBusquedaEstudiante(e.target.value);
                    cargarEstudiantes(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      cargarEstudiantes(busquedaEstudiante);
                    }
                  }}
                />
              </div>
              <Button
                onClick={() => cargarEstudiantes(busquedaEstudiante)}
                disabled={cargandoEstudiantes}
              >
                <Search className="h-4 w-4 mr-2" />
                Buscar
              </Button>
              {busquedaEstudiante && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setBusquedaEstudiante("");
                    cargarEstudiantes();
                  }}
                >
                  Limpiar
                </Button>
              )}
            </div>
            
            {cargandoEstudiantes ? (
              <div className="text-center py-4">
                <div className="animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
                <p className="text-sm text-muted-foreground">Buscando estudiantes...</p>
              </div>
            ) : estudiantes.length > 0 ? (
              <Select
                value={estudianteSeleccionadoId || ""}
                onValueChange={(value) => {
                  // Limpiar estadísticas anteriores antes de cambiar
                  setEstadisticas(null);
                  setEstudianteSeleccionadoId(value);
                  // La recarga se hará automáticamente por el useEffect que depende de estudianteSeleccionadoId
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecciona un estudiante" />
                </SelectTrigger>
                <SelectContent>
                  {estudiantes.map((estudiante) => (
                    <SelectItem key={estudiante.id} value={estudiante.id}>
                      {estudiante.nombre} ({estudiante.email})
                      {estudiante.grado && ` - ${estudiante.grado}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                {busquedaEstudiante
                  ? "No se encontraron estudiantes con ese criterio"
                  : "No hay estudiantes disponibles"}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {usuarioRol === "padre" && (!hijoSeleccionadoId || hijos.length === 0) && (
        <Card className="glass-effect pixel-border">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <p className="text-muted-foreground">
                {hijos.length === 0
                  ? "No tienes hijos asignados. Agrega hijos en la sección 'Mis Hijos' para ver su overview."
                  : "Selecciona un hijo para ver su overview"}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {usuarioRol === "docente" && !estudianteSeleccionadoId && (
        <Card className="glass-effect pixel-border">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <p className="text-muted-foreground">
                Busca y selecciona un estudiante para ver su overview
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Controles y Generar Reporte - Solo mostrar si hay hijo/estudiante seleccionado o no es padre/docente */}
      {((usuarioRol !== "padre" && usuarioRol !== "docente") || 
        (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0) ||
        (usuarioRol === "docente" && estudianteSeleccionadoId && estudiantes.length > 0)) && (
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div className="flex gap-2 items-center">
          <Label htmlFor="dias">Período:</Label>
          <Select
            value={dias.toString()}
            onValueChange={(value) => {
              setDias(Number(value));
              cargarEstadisticas(Number(value));
            }}
          >
            <SelectTrigger id="dias" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 días</SelectItem>
              <SelectItem value="30">30 días</SelectItem>
              <SelectItem value="90">90 días</SelectItem>
              <SelectItem value="180">180 días</SelectItem>
              <SelectItem value="365">365 días</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              console.log("🔄 Refrescando estadísticas...");
              cargarEstadisticas(dias);
              cargarReportes();
              toast({
                title: "Actualizado",
                description: "Estadísticas actualizadas",
              });
            }}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Actualizar
          </Button>

          <Dialog>
            <DialogTrigger asChild>
              <Button>
                <Calendar className="h-4 w-4 mr-2" />
                Generar Reporte
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Generar Nuevo Reporte</DialogTitle>
                <DialogDescription>
                  Selecciona el período para el reporte
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="periodo">Período</Label>
                  <Select
                    value={periodoReporte}
                    onValueChange={(value: "semanal" | "mensual" | "anual") =>
                      setPeriodoReporte(value)
                    }
                  >
                    <SelectTrigger id="periodo">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="mensual">Mensual</SelectItem>
                      <SelectItem value="anual">Anual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  onClick={generarReporte}
                  disabled={generandoReporte}
                >
                  {generandoReporte ? "Generando..." : "Generar"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      )}

      {/* Mensaje si no hay datos - Solo mostrar si hay hijo/estudiante seleccionado o no es padre/docente */}
      {((usuarioRol !== "padre" && usuarioRol !== "docente") || 
        (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0) ||
        (usuarioRol === "docente" && estudianteSeleccionadoId && estudiantes.length > 0)) && sinDatos && (
        <Card className="glass-effect pixel-border">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground font-medium">
                {estadisticas?.mensaje || "No hay datos disponibles"}
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Comienza registrando tus actividades diarias en la sección "Registro de hábitos"
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards - Solo mostrar si hay datos y (no es padre/docente o hay hijo/estudiante seleccionado) */}
      {!sinDatos && estadisticas && 
        ((usuarioRol !== "padre" && usuarioRol !== "docente") || 
         (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0) ||
         (usuarioRol === "docente" && estudianteSeleccionadoId && estudiantes.length > 0)) && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Gamepad2 className="h-4 w-4" />
                HORAS DE JUEGO
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {estadisticas.horas_totales?.juego?.toFixed(1) || "0.0"}h
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Promedio: {estadisticas.promedios_diarios?.juego?.toFixed(1) || "0.0"}h/día
              </p>
            </CardContent>
          </Card>

          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                HORAS DE ESTUDIO
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {estadisticas.horas_totales?.estudio?.toFixed(1) || "0.0"}h
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Promedio: {estadisticas.promedios_diarios?.estudio?.toFixed(1) || "0.0"}h/día
              </p>
            </CardContent>
          </Card>

          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                BALANCE
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {estadisticas.balance?.porcentaje?.toFixed(1) || "0.0"}%
              </div>
              <Badge
                variant={
                  (estadisticas.balance?.porcentaje || 0) >= 70
                    ? "default"
                    : (estadisticas.balance?.porcentaje || 0) >= 50
                    ? "secondary"
                    : "destructive"
                }
                className="mt-1"
              >
                {estadisticas.balance?.evaluacion || "Sin datos"}
              </Badge>
            </CardContent>
          </Card>

          <Card className="glass-effect pixel-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Clock className="h-4 w-4" />
                REGISTROS
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-primary">
                {estadisticas.total_registros || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {estadisticas.periodo_analizado?.dias || dias} días analizados
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Gráficos - Solo mostrar si hay datos y (no es padre/docente o hay hijo/estudiante seleccionado) */}
      {!sinDatos && estadisticas && 
        ((usuarioRol !== "padre" && usuarioRol !== "docente") || 
         (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0) ||
         (usuarioRol === "docente" && estudianteSeleccionadoId && estudiantes.length > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico de Tendencias Semanales */}
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Tendencias Semanales</CardTitle>
            <CardDescription>Promedio de horas por semana</CardDescription>
          </CardHeader>
          <CardContent>
            {datosGrafico.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={datosGrafico}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(232, 180, 77, 0.1)"
                  />
                  <XAxis dataKey="semana" stroke="hsl(var(--foreground))" />
                  <YAxis stroke="hsl(var(--foreground))" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(38, 37, 61, 0.9)",
                      border: "2px solid rgba(232, 180, 77, 0.3)",
                      borderRadius: "4px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="juego"
                    stroke="#E8B44D"
                    strokeWidth={2}
                    name="Juego"
                  />
                  <Line
                    type="monotone"
                    dataKey="estudio"
                    stroke="#4A90E2"
                    strokeWidth={2}
                    name="Estudio"
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No hay datos suficientes para mostrar tendencias
              </div>
            )}
          </CardContent>
        </Card>

        {/* Gráfico de Estados Emocionales */}
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Estados Emocionales</CardTitle>
            <CardDescription>Distribución de estados registrados</CardDescription>
          </CardHeader>
          <CardContent>
            {datosEmocionales.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={datosEmocionales}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) =>
                      `${name}: ${(percent * 100).toFixed(0)}%`
                    }
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {datosEmocionales.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No hay estados emocionales registrados
              </div>
            )}
          </CardContent>
        </Card>
        </div>
      )}

      {/* Recomendaciones y Balance - Solo mostrar si hay datos y (no es padre/docente o hay hijo/estudiante seleccionado) */}
      {!sinDatos && estadisticas && 
        ((usuarioRol !== "padre" && usuarioRol !== "docente") || 
         (usuarioRol === "padre" && hijoSeleccionadoId && hijos.length > 0) ||
         (usuarioRol === "docente" && estudianteSeleccionadoId && estudiantes.length > 0)) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Recomendaciones</CardTitle>
            <CardDescription>Basadas en tu actividad reciente</CardDescription>
          </CardHeader>
          <CardContent>
            {estadisticas.recomendaciones && estadisticas.recomendaciones.length > 0 ? (
              <ul className="space-y-2">
                {estadisticas.recomendaciones.map((rec, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <span className="mt-1">•</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No hay recomendaciones disponibles</p>
            )}
          </CardContent>
        </Card>

        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Análisis de Balance</CardTitle>
            <CardDescription>Días con balance saludable</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>Días con buen balance</span>
                <span>
                  {estadisticas.balance?.dias_con_buen_balance || 0} /{" "}
                  {estadisticas.total_registros || 0}
                </span>
              </div>
              <Progress
                value={estadisticas.balance?.porcentaje || 0}
                className="h-3"
              />
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Máximo Juego</p>
                <p className="font-semibold">
                  {estadisticas.maximos?.juego?.horas?.toFixed(1) || "0.0"}h
                </p>
                <p className="text-xs text-muted-foreground">
                  {estadisticas.maximos?.juego?.fecha
                    ? new Date(estadisticas.maximos.juego.fecha).toLocaleDateString("es-ES")
                    : "-"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Máximo Estudio</p>
                <p className="font-semibold">
                  {estadisticas.maximos?.estudio?.horas?.toFixed(1) || "0.0"}h
                </p>
                <p className="text-xs text-muted-foreground">
                  {estadisticas.maximos?.estudio?.fecha
                    ? new Date(estadisticas.maximos.estudio.fecha).toLocaleDateString("es-ES")
                    : "-"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        </div>
      )}

      {/* Reportes Generados - Solo para no padres ni docentes */}
      {usuarioRol !== "padre" && usuarioRol !== "docente" && reportes.length > 0 && (
        <Card className="glass-effect pixel-border">
          <CardHeader>
            <CardTitle className="text-primary">Reportes Generados</CardTitle>
            <CardDescription>Historial de reportes creados</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {reportes.slice(0, 5).map((reporte) => (
                <div
                  key={reporte.id}
                  className="flex items-center justify-between p-3 border rounded-md"
                >
                  <div>
                    <p className="font-medium capitalize">{reporte.periodo}</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(reporte.fecha_generacion).toLocaleDateString("es-ES", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                  <Badge variant="outline">{reporte.periodo.toUpperCase()}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

