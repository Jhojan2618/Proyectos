import { useState, useEffect } from "react";
import apiClient from "@/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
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
  Trophy,
  Plus,
  Eye,
  FileText,
  CheckCircle2,
  XCircle,
  BarChart3,
  AlertCircle,
  Edit,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Encuesta {
  id: string;
  titulo: string;
  descripcion?: string;
  tipo: "emocional" | "academico" | "habitos";
  activa: boolean;
  fecha_creacion: string;
}

interface Pregunta {
  id: string;
  encuesta_id: string;
  texto: string;
  tipo_respuesta: "texto" | "multiple" | "escala" | "si_no";
  opciones: string[];
  orden: number;
  obligatoria: boolean;
}

interface RespuestaEncuesta {
  id: string;
  encuesta_id: string;
  pregunta_id: string;
  usuario_id: string;
  respuesta: string;
  fecha_respuesta: string;
}

interface RespuestaFormulario {
  pregunta_id: string;
  respuesta: string;
}

export const EncuestasSection = ({ usuarioRol }: { usuarioRol: string }) => {
  const [encuestas, setEncuestas] = useState<Encuesta[]>([]);
  const [encuestaSeleccionada, setEncuestaSeleccionada] = useState<Encuesta | null>(null);
  const [preguntas, setPreguntas] = useState<Pregunta[]>([]);
  const [respuestasUsuario, setRespuestasUsuario] = useState<RespuestaEncuesta[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondiendo, setRespondiendo] = useState(false);
  const [filtroActiva, setFiltroActiva] = useState<boolean | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<string | null>(null);
  const [dialogDetallesAbierto, setDialogDetallesAbierto] = useState(false);
  const [dialogResponderAbierto, setDialogResponderAbierto] = useState(false);
  const [dialogCrearAbierto, setDialogCrearAbierto] = useState(false);
  const [dialogPreguntaAbierto, setDialogPreguntaAbierto] = useState(false);
  const [dialogResultadosAbierto, setDialogResultadosAbierto] = useState(false);
  const { toast } = useToast();

  const [respuestasFormulario, setRespuestasFormulario] = useState<Record<string, string>>({});

  const [nuevaEncuesta, setNuevaEncuesta] = useState({
    titulo: "",
    descripcion: "",
    tipo: "emocional" as "emocional" | "academico" | "habitos",
    activa: true,
  });

  const [nuevaPregunta, setNuevaPregunta] = useState({
    texto: "",
    tipo_respuesta: "texto" as "texto" | "multiple" | "escala" | "si_no",
    opciones: [] as string[],
    orden: 1,
    obligatoria: true,
  });

  const [opcionTemporal, setOpcionTemporal] = useState("");

  const esAdmin = usuarioRol === "admin";
  const esDocente = usuarioRol === "docente";
  const puedeCrear = esAdmin || esDocente;

  const cargarEncuestas = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filtroActiva !== null) {
        params.append("activa", filtroActiva.toString());
      }
      if (filtroTipo) {
        params.append("tipo", filtroTipo);
      }

      const queryString = params.toString();
      const endpoint = `/encuestas${queryString ? `?${queryString}` : ""}`;
      const data = await apiClient.get<Encuesta[]>(endpoint);
      setEncuestas(data);
    } catch (error: any) {
      console.error("Error al cargar encuestas:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las encuestas",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarEncuestas();
  }, [filtroActiva, filtroTipo]);

  const cargarPreguntas = async (encuestaId: string) => {
    try {
      const data = await apiClient.get<Pregunta[]>(`/encuestas/${encuestaId}/preguntas`);
      setPreguntas(data.sort((a, b) => a.orden - b.orden));
    } catch (error: any) {
      console.error("Error al cargar preguntas:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las preguntas",
        variant: "destructive",
      });
    }
  };

  const cargarRespuestasUsuario = async (encuestaId: string) => {
    try {
      const data = await apiClient.get<RespuestaEncuesta[]>(
        `/encuestas/${encuestaId}/mis-respuestas`
      );
      setRespuestasUsuario(data);
      return data;
    } catch (error: any) {
      console.error("Error al cargar respuestas:", error);
      return [];
    }
  };

  const abrirEncuesta = async (encuesta: Encuesta, responder: boolean = false) => {
    setEncuestaSeleccionada(encuesta);
    setDialogDetallesAbierto(true);
    await cargarPreguntas(encuesta.id);
    const respuestas = await cargarRespuestasUsuario(encuesta.id);
    
    // Si quiere responder y no ha respondido, abrir formulario
    if (responder && respuestas.length === 0 && encuesta.activa) {
      setDialogResponderAbierto(true);
    }
  };

  const validarRespuestas = (): string | null => {
    for (const pregunta of preguntas) {
      if (pregunta.obligatoria && !respuestasFormulario[pregunta.id]) {
        return `La pregunta "${pregunta.texto}" es obligatoria`;
      }
    }
    return null;
  };

  const responderEncuesta = async () => {
    const error = validarRespuestas();
    if (error) {
      toast({
        title: "Error de validación",
        description: error,
        variant: "destructive",
      });
      return;
    }

    if (!encuestaSeleccionada) return;

    try {
      setRespondiendo(true);
      const respuestas: RespuestaFormulario[] = preguntas.map((pregunta) => ({
        pregunta_id: pregunta.id,
        respuesta: respuestasFormulario[pregunta.id] || "",
      }));

      await apiClient.post(`/encuestas/${encuestaSeleccionada.id}/responder`, respuestas);
      toast({
        title: "Éxito",
        description: "Encuesta respondida exitosamente",
      });
      setDialogResponderAbierto(false);
      setRespuestasFormulario({});
      cargarEncuestas();
      await cargarRespuestasUsuario(encuestaSeleccionada.id);
    } catch (error: any) {
      console.error("Error al responder encuesta:", error);
      const mensaje =
        error.message?.includes("Ya has respondido")
          ? "Ya has respondido esta encuesta. Solo puedes responder una vez."
          : "No se pudo enviar la encuesta";
      toast({
        title: "Error",
        description: mensaje,
        variant: "destructive",
      });
    } finally {
      setRespondiendo(false);
    }
  };

  const crearEncuesta = async () => {
    if (!nuevaEncuesta.titulo || nuevaEncuesta.titulo.length < 5) {
      toast({
        title: "Error de validación",
        description: "El título debe tener al menos 5 caracteres",
        variant: "destructive",
      });
      return;
    }

    try {
      await apiClient.post("/encuestas", nuevaEncuesta);
      toast({
        title: "Éxito",
        description: "Encuesta creada exitosamente",
      });
      setDialogCrearAbierto(false);
      setNuevaEncuesta({
        titulo: "",
        descripcion: "",
        tipo: "emocional",
        activa: true,
      });
      cargarEncuestas();
    } catch (error: any) {
      console.error("Error al crear encuesta:", error);
      toast({
        title: "Error",
        description: "No se pudo crear la encuesta",
        variant: "destructive",
      });
    }
  };

  const agregarOpcion = () => {
    if (opcionTemporal.trim()) {
      setNuevaPregunta({
        ...nuevaPregunta,
        opciones: [...nuevaPregunta.opciones, opcionTemporal.trim()],
      });
      setOpcionTemporal("");
    }
  };

  const eliminarOpcion = (index: number) => {
    const nuevasOpciones = nuevaPregunta.opciones.filter((_, i) => i !== index);
    setNuevaPregunta({ ...nuevaPregunta, opciones: nuevasOpciones });
  };

  const crearPregunta = async () => {
    if (!encuestaSeleccionada) return;

    if (!nuevaPregunta.texto || nuevaPregunta.texto.length < 5) {
      toast({
        title: "Error de validación",
        description: "El texto de la pregunta debe tener al menos 5 caracteres",
        variant: "destructive",
      });
      return;
    }

    if (
      (nuevaPregunta.tipo_respuesta === "multiple" || nuevaPregunta.tipo_respuesta === "escala") &&
      nuevaPregunta.opciones.length < 2
    ) {
      toast({
        title: "Error de validación",
        description: "Debes agregar al menos 2 opciones para este tipo de pregunta",
        variant: "destructive",
      });
      return;
    }

    try {
      await apiClient.post(`/encuestas/${encuestaSeleccionada.id}/preguntas`, nuevaPregunta);
      toast({
        title: "Éxito",
        description: "Pregunta creada exitosamente",
      });
      setDialogPreguntaAbierto(false);
      setNuevaPregunta({
        texto: "",
        tipo_respuesta: "texto",
        opciones: [],
        orden: preguntas.length + 1,
        obligatoria: true,
      });
      await cargarPreguntas(encuestaSeleccionada.id);
    } catch (error: any) {
      console.error("Error al crear pregunta:", error);
      toast({
        title: "Error",
        description: "No se pudo crear la pregunta",
        variant: "destructive",
      });
    }
  };

  const verResultados = async (encuestaId: string) => {
    try {
      const data = await apiClient.get(`/encuestas/${encuestaId}/resultados`);
      // Aquí podrías mostrar los resultados en un diálogo o modal
      console.log("Resultados:", data);
      toast({
        title: "Resultados cargados",
        description: `Total de respuestas: ${data.total_respuestas}`,
      });
    } catch (error: any) {
      console.error("Error al cargar resultados:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los resultados",
        variant: "destructive",
      });
    }
  };

  const getTipoLabel = (tipo: string) => {
    const tipos: Record<string, string> = {
      emocional: "Emocional",
      academico: "Académico",
      habitos: "Hábitos",
    };
    return tipos[tipo] || tipo;
  };

  const getTipoBadge = (tipo: string) => {
    const variants: Record<string, "default" | "secondary" | "outline"> = {
      emocional: "default",
      academico: "secondary",
      habitos: "outline",
    };
    return (
      <Badge variant={variants[tipo] || "outline"}>{getTipoLabel(tipo)}</Badge>
    );
  };

  const yaRespondio = encuestaSeleccionada
    ? respuestasUsuario.some((r) => r.encuesta_id === encuestaSeleccionada.id)
    : false;
  const puedeResponder = encuestaSeleccionada?.activa && !yaRespondio;

  return (
    <div className="space-y-6">
      {/* Header y Filtros */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-primary flex items-center gap-2">
            <Trophy className="h-8 w-8" />
            Encuestas
          </h2>
          <p className="text-muted-foreground mt-1">
            {esDocente
              ? "Crea y gestiona encuestas para los estudiantes"
              : "Responde encuestas sobre tu bienestar emocional y hábitos"}
          </p>
        </div>
        {puedeCrear && (
          <Dialog open={dialogCrearAbierto} onOpenChange={setDialogCrearAbierto}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Crear Encuesta
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Crear Nueva Encuesta</DialogTitle>
                <DialogDescription>
                  Crea una nueva encuesta para los usuarios
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="titulo">Título</Label>
                  <Input
                    id="titulo"
                    value={nuevaEncuesta.titulo}
                    onChange={(e) =>
                      setNuevaEncuesta({ ...nuevaEncuesta, titulo: e.target.value })
                    }
                    placeholder="Ej: Encuesta de Bienestar Emocional"
                  />
                </div>
                <div>
                  <Label htmlFor="descripcion">Descripción (Opcional)</Label>
                  <Textarea
                    id="descripcion"
                    value={nuevaEncuesta.descripcion}
                    onChange={(e) =>
                      setNuevaEncuesta({ ...nuevaEncuesta, descripcion: e.target.value })
                    }
                    placeholder="Describe el propósito de esta encuesta..."
                    rows={3}
                  />
                </div>
                <div>
                  <Label htmlFor="tipo">Tipo de Encuesta</Label>
                  <Select
                    value={nuevaEncuesta.tipo}
                    onValueChange={(value: "emocional" | "academico" | "habitos") =>
                      setNuevaEncuesta({ ...nuevaEncuesta, tipo: value })
                    }
                  >
                    <SelectTrigger id="tipo">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="emocional">Emocional</SelectItem>
                      <SelectItem value="academico">Académico</SelectItem>
                      <SelectItem value="habitos">Hábitos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="activa">Encuesta Activa</Label>
                    <p className="text-sm text-muted-foreground">
                      Solo las encuestas activas pueden ser respondidas
                    </p>
                  </div>
                  <Switch
                    id="activa"
                    checked={nuevaEncuesta.activa}
                    onCheckedChange={(checked) =>
                      setNuevaEncuesta({ ...nuevaEncuesta, activa: checked })
                    }
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialogCrearAbierto(false)}>
                  Cancelar
                </Button>
                <Button onClick={crearEncuesta}>Crear Encuesta</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filtros */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="flex gap-2">
              <Button
                variant={filtroActiva === null ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroActiva(null)}
              >
                Todas
              </Button>
              <Button
                variant={filtroActiva === true ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroActiva(true)}
              >
                Activas
              </Button>
              <Button
                variant={filtroActiva === false ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroActiva(false)}
              >
                Inactivas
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
                variant={filtroTipo === "emocional" ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroTipo("emocional")}
              >
                Emocional
              </Button>
              <Button
                variant={filtroTipo === "academico" ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroTipo("academico")}
              >
                Académico
              </Button>
              <Button
                variant={filtroTipo === "habitos" ? "default" : "outline"}
                size="sm"
                onClick={() => setFiltroTipo("habitos")}
              >
                Hábitos
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lista de Encuestas */}
      <Card className="glass-effect pixel-border">
        <CardHeader>
          <CardTitle className="text-primary">Encuestas Disponibles</CardTitle>
          <CardDescription>
            {encuestas.length === 0
              ? "No hay encuestas"
              : `${encuestas.length} encuesta${encuestas.length !== 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p className="text-muted-foreground">Cargando encuestas...</p>
            </div>
          ) : encuestas.length === 0 ? (
            <div className="text-center py-12">
              <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No hay encuestas disponibles</p>
            </div>
          ) : (
            <div className="space-y-4">
              {encuestas.map((encuesta) => (
                <Card key={encuesta.id} className="border-border">
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-semibold text-lg">{encuesta.titulo}</h3>
                          {getTipoBadge(encuesta.tipo)}
                          {encuesta.activa ? (
                            <Badge variant="default" className="bg-green-500">
                              Activa
                            </Badge>
                          ) : (
                            <Badge variant="outline">Inactiva</Badge>
                          )}
                        </div>
                        {encuesta.descripcion && (
                          <p className="text-muted-foreground mb-3">{encuesta.descripcion}</p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          Creada: {new Date(encuesta.fecha_creacion).toLocaleDateString("es-ES")}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => abrirEncuesta(encuesta, false)}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Ver Detalles
                        </Button>
                        {!esDocente && encuesta.activa && (
                          <Button
                            size="sm"
                            onClick={() => abrirEncuesta(encuesta, true)}
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            Responder
                          </Button>
                        )}
                        {puedeCrear && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => verResultados(encuesta.id)}
                          >
                            <BarChart3 className="h-4 w-4 mr-2" />
                            Resultados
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

      {/* Dialog de Detalles y Responder Encuesta */}
      {encuestaSeleccionada && (
        <Dialog
          open={dialogDetallesAbierto}
          onOpenChange={(open) => {
            setDialogDetallesAbierto(open);
            if (!open) {
              setEncuestaSeleccionada(null);
              setPreguntas([]);
              setRespuestasFormulario({});
              setDialogResponderAbierto(false);
            }
          }}
        >
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{encuestaSeleccionada.titulo}</DialogTitle>
              <DialogDescription>
                {encuestaSeleccionada.descripcion || "Responde las siguientes preguntas"}
              </DialogDescription>
            </DialogHeader>

            {yaRespondio ? (
              <div className="space-y-4 py-4">
                <div className="p-4 bg-green-500/20 border border-green-500 rounded-md">
                  <div className="flex items-center gap-2 text-green-500">
                    <CheckCircle2 className="h-5 w-5" />
                    <p className="font-medium">Ya has respondido esta encuesta</p>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    Fecha de respuesta:{" "}
                    {new Date(respuestasUsuario[0]?.fecha_respuesta).toLocaleDateString("es-ES")}
                  </p>
                </div>
                <div className="space-y-4">
                  <h4 className="font-semibold">Tus Respuestas:</h4>
                  {preguntas.map((pregunta) => {
                    const respuesta = respuestasUsuario.find(
                      (r) => r.pregunta_id === pregunta.id
                    );
                    return (
                      <div key={pregunta.id} className="p-4 border rounded-md">
                        <p className="font-medium mb-2">{pregunta.texto}</p>
                        <p className="text-muted-foreground">
                          {respuesta?.respuesta || "Sin respuesta"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : !encuestaSeleccionada.activa ? (
              <div className="p-4 bg-yellow-500/20 border border-yellow-500 rounded-md">
                <div className="flex items-center gap-2 text-yellow-500">
                  <AlertCircle className="h-5 w-5" />
                  <p className="font-medium">Esta encuesta no está activa</p>
                </div>
              </div>
            ) : esDocente ? (
              <div className="space-y-4 py-4">
                <div className="p-4 bg-blue-500/20 border border-blue-500 rounded-md">
                  <div className="flex items-center gap-2 text-blue-500">
                    <AlertCircle className="h-5 w-5" />
                    <p className="font-medium">Vista de Docente</p>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    Esta encuesta está disponible para todos los estudiantes. Puedes ver las preguntas y agregar más si es necesario.
                  </p>
                </div>
                {preguntas.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                    <p className="text-muted-foreground">
                      Esta encuesta no tiene preguntas aún
                    </p>
                    <Button
                      className="mt-4"
                      onClick={() => setDialogPreguntaAbierto(true)}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Agregar Primera Pregunta
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold">Preguntas de la Encuesta:</h4>
                      <Button
                        size="sm"
                        onClick={() => setDialogPreguntaAbierto(true)}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Agregar Pregunta
                      </Button>
                    </div>
                    {preguntas.map((pregunta, index) => (
                      <div key={pregunta.id} className="p-4 border rounded-md">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="font-medium text-sm text-muted-foreground">
                                Pregunta {index + 1}
                              </span>
                              {pregunta.obligatoria && (
                                <Badge variant="outline" className="text-xs">
                                  Obligatoria
                                </Badge>
                              )}
                              <Badge variant="secondary" className="text-xs">
                                {pregunta.tipo_respuesta}
                              </Badge>
                            </div>
                            <p className="font-medium">{pregunta.texto}</p>
                            {pregunta.opciones && pregunta.opciones.length > 0 && (
                              <div className="mt-2">
                                <p className="text-sm text-muted-foreground mb-1">Opciones:</p>
                                <ul className="list-disc list-inside text-sm text-muted-foreground">
                                  {pregunta.opciones.map((opcion, idx) => (
                                    <li key={idx}>{opcion}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4 py-4">
                {preguntas.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                    <p className="text-muted-foreground">
                      Esta encuesta no tiene preguntas aún
                    </p>
                    {puedeCrear && (
                      <Button
                        className="mt-4"
                        onClick={() => setDialogPreguntaAbierto(true)}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Agregar Primera Pregunta
                      </Button>
                    )}
                  </div>
                ) : dialogResponderAbierto ? (
                  <>
                    {preguntas.map((pregunta) => (
                      <div key={pregunta.id} className="space-y-2">
                        <Label className="text-base">
                          {pregunta.texto}
                          {pregunta.obligatoria && (
                            <span className="text-red-500 ml-1">*</span>
                          )}
                        </Label>
                        {pregunta.tipo_respuesta === "texto" && (
                          <Textarea
                            value={respuestasFormulario[pregunta.id] || ""}
                            onChange={(e) =>
                              setRespuestasFormulario({
                                ...respuestasFormulario,
                                [pregunta.id]: e.target.value,
                              })
                            }
                            placeholder="Escribe tu respuesta..."
                            rows={3}
                          />
                        )}
                        {pregunta.tipo_respuesta === "si_no" && (
                          <RadioGroup
                            value={respuestasFormulario[pregunta.id] || ""}
                            onValueChange={(value) =>
                              setRespuestasFormulario({
                                ...respuestasFormulario,
                                [pregunta.id]: value,
                              })
                            }
                          >
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem value="si" id={`${pregunta.id}-si`} />
                              <Label htmlFor={`${pregunta.id}-si`}>Sí</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                              <RadioGroupItem value="no" id={`${pregunta.id}-no`} />
                              <Label htmlFor={`${pregunta.id}-no`}>No</Label>
                            </div>
                          </RadioGroup>
                        )}
                        {pregunta.tipo_respuesta === "multiple" && (
                          <RadioGroup
                            value={respuestasFormulario[pregunta.id] || ""}
                            onValueChange={(value) =>
                              setRespuestasFormulario({
                                ...respuestasFormulario,
                                [pregunta.id]: value,
                              })
                            }
                          >
                            {pregunta.opciones.map((opcion, index) => (
                              <div key={index} className="flex items-center space-x-2">
                                <RadioGroupItem
                                  value={opcion}
                                  id={`${pregunta.id}-${index}`}
                                />
                                <Label htmlFor={`${pregunta.id}-${index}`}>{opcion}</Label>
                              </div>
                            ))}
                          </RadioGroup>
                        )}
                        {pregunta.tipo_respuesta === "escala" && (
                          <RadioGroup
                            value={respuestasFormulario[pregunta.id] || ""}
                            onValueChange={(value) =>
                              setRespuestasFormulario({
                                ...respuestasFormulario,
                                [pregunta.id]: value,
                              })
                            }
                          >
                            {pregunta.opciones.map((opcion, index) => (
                              <div key={index} className="flex items-center space-x-2">
                                <RadioGroupItem
                                  value={opcion}
                                  id={`${pregunta.id}-${index}`}
                                />
                                <Label htmlFor={`${pregunta.id}-${index}`}>{opcion}</Label>
                              </div>
                            ))}
                          </RadioGroup>
                        )}
                      </div>
                    ))}
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setDialogResponderAbierto(false);
                          setRespuestasFormulario({});
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button onClick={responderEncuesta} disabled={respondiendo}>
                        {respondiendo ? "Enviando..." : "Enviar Respuestas"}
                      </Button>
                    </DialogFooter>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 bg-blue-500/20 border border-blue-500 rounded-md">
                      <p className="text-blue-500 font-medium">
                        Esta encuesta tiene {preguntas.length} pregunta{preguntas.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                    {puedeResponder && (
                      <Button
                        onClick={() => setDialogResponderAbierto(true)}
                        className="w-full"
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        Responder Encuesta
                      </Button>
                    )}
                    <div className="space-y-2">
                      <h4 className="font-semibold">Preguntas:</h4>
                      {preguntas.map((pregunta) => (
                        <div key={pregunta.id} className="p-3 border rounded-md">
                          <p className="font-medium">{pregunta.texto}</p>
                          <div className="flex gap-2 mt-2">
                            <Badge variant="outline">{pregunta.tipo_respuesta}</Badge>
                            {pregunta.obligatoria && (
                              <Badge variant="destructive">Obligatoria</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {puedeCrear && preguntas.length > 0 && (
              <div className="mt-4 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => setDialogPreguntaAbierto(true)}
                  className="w-full"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Agregar Pregunta
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {/* Dialog para Crear Pregunta (Admin) */}
      {encuestaSeleccionada && (
        <Dialog open={dialogPreguntaAbierto} onOpenChange={setDialogPreguntaAbierto}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Agregar Pregunta</DialogTitle>
              <DialogDescription>
                Crea una nueva pregunta para la encuesta "{encuestaSeleccionada.titulo}"
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <Label htmlFor="texto_pregunta">Texto de la Pregunta</Label>
                <Textarea
                  id="texto_pregunta"
                  value={nuevaPregunta.texto}
                  onChange={(e) =>
                    setNuevaPregunta({ ...nuevaPregunta, texto: e.target.value })
                  }
                  placeholder="Escribe la pregunta..."
                  rows={3}
                />
              </div>
              <div>
                <Label htmlFor="tipo_respuesta">Tipo de Respuesta</Label>
                <Select
                  value={nuevaPregunta.tipo_respuesta}
                  onValueChange={(
                    value: "texto" | "multiple" | "escala" | "si_no"
                  ) => {
                    setNuevaPregunta({
                      ...nuevaPregunta,
                      tipo_respuesta: value,
                      opciones: value === "si_no" ? [] : nuevaPregunta.opciones,
                    });
                  }}
                >
                  <SelectTrigger id="tipo_respuesta">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="texto">Texto Libre</SelectItem>
                    <SelectItem value="si_no">Sí/No</SelectItem>
                    <SelectItem value="multiple">Opción Múltiple</SelectItem>
                    <SelectItem value="escala">Escala</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(nuevaPregunta.tipo_respuesta === "multiple" ||
                nuevaPregunta.tipo_respuesta === "escala") && (
                <div>
                  <Label>Opciones</Label>
                  <div className="space-y-2 mt-2">
                    {nuevaPregunta.opciones.map((opcion, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Input value={opcion} disabled />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => eliminarOpcion(index)}
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <Input
                        value={opcionTemporal}
                        onChange={(e) => setOpcionTemporal(e.target.value)}
                        placeholder="Nueva opción..."
                        onKeyPress={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            agregarOpcion();
                          }
                        }}
                      />
                      <Button variant="outline" onClick={agregarOpcion}>
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="orden">Orden</Label>
                  <Input
                    id="orden"
                    type="number"
                    min="1"
                    value={nuevaPregunta.orden}
                    onChange={(e) =>
                      setNuevaPregunta({
                        ...nuevaPregunta,
                        orden: parseInt(e.target.value) || 1,
                      })
                    }
                    className="w-24"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id="obligatoria"
                    checked={nuevaPregunta.obligatoria}
                    onCheckedChange={(checked) =>
                      setNuevaPregunta({ ...nuevaPregunta, obligatoria: checked })
                    }
                  />
                  <Label htmlFor="obligatoria">Obligatoria</Label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogPreguntaAbierto(false)}>
                Cancelar
              </Button>
              <Button onClick={crearPregunta}>Agregar Pregunta</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

