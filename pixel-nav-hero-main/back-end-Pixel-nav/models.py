from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, EmailStr
from bson import ObjectId

class PyObjectId(ObjectId):  # Clase personalizada para manejar ObjectId de MongoDB
    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v):
        if not ObjectId.is_valid(v):
            raise ValueError("ObjectId inválido")
        return ObjectId(v)

    @classmethod
    def __get_pydantic_json_schema__(cls, schema):
        schema.update(type="string")
        return schema

class Usuario(BaseModel):  # Modelo de Usuario
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    nombre: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password_hash: str
    rol: str = Field(..., pattern="^(admin|padre|estudiante|docente)$")
    activo: bool = True
    verificado: bool = False
    fecha_registro: datetime = Field(default_factory=datetime.utcnow)
    fecha_actualizacion: datetime = Field(default_factory=datetime.utcnow)
    
    # Información adicional según el rol
    edad: Optional[int] = None  # Para estudiantes
    grado: Optional[str] = None  # Para estudiantes
    hijos_ids: Optional[List[str]] = []  # Para padres
    estudiantes_ids: Optional[List[str]] = []  # Para docentes
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
        json_schema_extra = {
            "example": {
                "nombre": "Juan Pérez",
                "email": "juan@ejemplo.com",
                "password_hash": "hashed_password",
                "rol": "estudiante",
                "edad": 15,
                "grado": "10"
            }
        }

class Configuracion(BaseModel):  # Modelo de Configuración de usuario
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    usuario_id: str
    limite_diario_horas_juego: int = 3
    limite_semanal_horas_juego: int = 15
    horarios_permitidos: List[dict] = []  # [{"dia": "lunes", "inicio": "16:00", "fin": "18:00"}]
    alertas_activas: bool = True
    umbral_alerta_juego: int = 3
    fecha_creacion: datetime = Field(default_factory=datetime.utcnow)
    fecha_actualizacion: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class RegistroActividad(BaseModel):  # Modelo de Registro de Actividad Diaria
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    usuario_id: str
    fecha: datetime = Field(default_factory=datetime.utcnow)
    horas_juego: float = Field(..., ge=0, le=24)
    horas_estudio: float = Field(..., ge=0, le=24)
    estado_emocional: Optional[str] = None  # feliz, triste, estresado, etc.
    notas: Optional[str] = None
    fecha_creacion: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class Encuesta(BaseModel):  # Modelo de Encuesta
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    titulo: str
    descripcion: Optional[str] = None
    tipo: str = Field(..., pattern="^(emocional|academico|habitos)$")
    activa: bool = True
    fecha_creacion: datetime = Field(default_factory=datetime.utcnow)
    fecha_actualizacion: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class Pregunta(BaseModel):  # Modelo de Pregunta de Encuesta
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    encuesta_id: str
    texto: str
    tipo_respuesta: str = Field(..., pattern="^(texto|multiple|escala|si_no)$")
    opciones: Optional[List[str]] = []  # Para preguntas de opción múltiple
    orden: int
    obligatoria: bool = True
    fecha_creacion: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class RespuestaEncuesta(BaseModel):  # Modelo de Respuesta a Encuesta
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    encuesta_id: str
    pregunta_id: str
    usuario_id: str
    respuesta: str
    fecha_respuesta: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class Reto(BaseModel):  # Modelo de Reto
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    titulo: str
    descripcion: str
    tipo: str = Field(..., pattern="^(estudio|juego|equilibrio)$")
    objetivo: str  # Ej: "Estudiar 2 horas diarias por 7 días"
    duracion_dias: int
    puntos: int = 10
    activo: bool = True
    fecha_creacion: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class ParticipacionReto(BaseModel):  # Modelo de Participación en Reto
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    reto_id: str
    usuario_id: str
    fecha_inicio: datetime = Field(default_factory=datetime.utcnow)
    fecha_fin: Optional[datetime] = None
    progreso: int = 0  # Porcentaje 0-100
    completado: bool = False
    fecha_completado: Optional[datetime] = None
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class Alerta(BaseModel):  # Modelo de Alerta
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    usuario_id: str
    tipo: str = Field(..., pattern="^(exceso_juego|bajo_estudio|emocional)$")
    titulo: str
    mensaje: str
    prioridad: str = Field(..., pattern="^(baja|media|alta)$")
    leida: bool = False
    fecha_creacion: datetime = Field(default_factory=datetime.utcnow)
    fecha_lectura: Optional[datetime] = None
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class Reporte(BaseModel):  # Modelo de Reporte
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    usuario_id: str
    periodo: str = Field(..., pattern="^(semanal|mensual|anual)$")
    fecha_inicio: datetime
    fecha_fin: datetime
    datos: dict  # Datos agregados del reporte
    fecha_generacion: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
