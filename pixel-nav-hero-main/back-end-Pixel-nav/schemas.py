from pydantic import BaseModel, EmailStr, Field, validator, model_validator
from typing import Optional, List
from datetime import datetime

# ============= SCHEMAS DE AUTENTICACIÓN =============

class UsuarioRegistro(BaseModel):
    """Schema para registro de nuevo usuario"""
    nombre: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8)
    rol: str = Field(..., pattern="^(padre|estudiante|docente)$")
    edad: Optional[int] = Field(None, ge=12, le=100)
    grado: Optional[str] = None
    
    @validator('password', pre=True)
    def validar_password(cls, v):
        if not any(char.isupper() for char in v):
            raise ValueError('La contraseña debe contener al menos una mayúscula')
        if not any(char.isdigit() for char in v):
            raise ValueError('La contraseña debe contener al menos un número')
        if not any(char in '!@#$%^&*()_+-=[]{}|;:,.<>?' for char in v):
            raise ValueError('La contraseña debe contener al menos un símbolo especial')
        return v
    
    class Config:
        json_schema_extra = {
            "example": {
                "nombre": "María López",
                "email": "maria@ejemplo.com",
                "password": "MiPassword123!",
                "rol": "estudiante",
                "edad": 15,
                "grado": "10"
            }
        }

class UsuarioLogin(BaseModel):
    """Schema para inicio de sesión"""
    email: EmailStr
    password: str

class Token(BaseModel):
    """Schema para respuesta de autenticación"""
    access_token: str
    token_type: str = "bearer"
    usuario: dict

class TokenData(BaseModel):
    """Schema para datos del token"""
    email: Optional[str] = None
    rol: Optional[str] = None

class UsuarioResponse(BaseModel):
    """Schema para respuesta de usuario"""
    id: str
    nombre: str
    email: EmailStr
    rol: str
    activo: bool
    verificado: bool
    fecha_registro: datetime
    edad: Optional[int] = None
    grado: Optional[str] = None

class ActualizarRol(BaseModel):
    """Schema para actualizar rol de usuario"""
    rol: str = Field(..., pattern="^(admin|padre|estudiante|docente)$")

# ============= SCHEMAS DE CONFIGURACIÓN =============

class ConfiguracionCreate(BaseModel):
    """Schema para crear configuración"""
    limite_diario_horas_juego: int = Field(3, ge=0, le=24)
    limite_semanal_horas_juego: int = Field(15, ge=0, le=168)
    horarios_permitidos: List[dict] = []
    alertas_activas: bool = True
    umbral_alerta_juego: int = Field(3, ge=1, le=24)
    
    class Config:
        json_schema_extra = {
            "example": {
                "limite_diario_horas_juego": 3,
                "limite_semanal_horas_juego": 15,
                "horarios_permitidos": [
                    {"dia": "lunes", "inicio": "16:00", "fin": "18:00"}
                ],
                "alertas_activas": True,
                "umbral_alerta_juego": 3
            }
        }

class ConfiguracionUpdate(BaseModel):
    """Schema para actualizar configuración"""
    limite_diario_horas_juego: Optional[int] = Field(None, ge=0, le=24)
    limite_semanal_horas_juego: Optional[int] = Field(None, ge=0, le=168)
    horarios_permitidos: Optional[List[dict]] = None
    alertas_activas: Optional[bool] = None
    umbral_alerta_juego: Optional[int] = Field(None, ge=1, le=24)

class ConfiguracionResponse(BaseModel):
    """Schema para respuesta de configuración"""
    id: str
    usuario_id: str
    limite_diario_horas_juego: int
    limite_semanal_horas_juego: int
    horarios_permitidos: List[dict]
    alertas_activas: bool
    umbral_alerta_juego: int
    fecha_creacion: datetime
    fecha_actualizacion: datetime

# ============= SCHEMAS DE REGISTRO DE ACTIVIDAD =============

class RegistroActividadCreate(BaseModel):
    """Schema para crear registro de actividad"""
    fecha: datetime
    horas_juego: float = Field(..., ge=0, le=24)
    horas_estudio: float = Field(..., ge=0, le=24)
    estado_emocional: Optional[str] = None
    notas: Optional[str] = Field(None, max_length=500)
    
    @model_validator(mode='after')
    def validar_total_horas(self):
        total = self.horas_juego + self.horas_estudio
        if total > 24:
            raise ValueError('El total de horas no puede superar 24')
        return self
    
    class Config:
        json_schema_extra = {
            "example": {
                "horas_juego": 2.5,
                "horas_estudio": 4.0,
                "estado_emocional": "feliz",
                "notas": "Buen día de estudio"
            }
        }

class RegistroActividadResponse(BaseModel):
    """Schema para respuesta de registro"""
    id: str
    usuario_id: str
    fecha: datetime
    horas_juego: float
    horas_estudio: float
    estado_emocional: Optional[str]
    notas: Optional[str]
    fecha_creacion: datetime

# ============= SCHEMAS DE ENCUESTAS =============

class EncuestaCreate(BaseModel):
    """Schema para crear encuesta"""
    titulo: str = Field(..., min_length=5, max_length=200)
    descripcion: Optional[str] = Field(None, max_length=1000)
    tipo: str = Field(..., pattern="^(emocional|academico|habitos)$")
    activa: bool = True

class EncuestaResponse(BaseModel):
    """Schema para respuesta de encuesta"""
    id: str
    titulo: str
    descripcion: Optional[str]
    tipo: str
    activa: bool
    fecha_creacion: datetime

class PreguntaCreate(BaseModel):
    """Schema para crear pregunta"""
    texto: str = Field(..., min_length=5, max_length=500)
    tipo_respuesta: str = Field(..., pattern="^(texto|multiple|escala|si_no)$")
    opciones: Optional[List[str]] = []
    orden: int = Field(..., ge=1)
    obligatoria: bool = True

class PreguntaResponse(BaseModel):
    """Schema para respuesta de pregunta"""
    id: str
    encuesta_id: str
    texto: str
    tipo_respuesta: str
    opciones: List[str]
    orden: int
    obligatoria: bool

class RespuestaEncuestaCreate(BaseModel):
    """Schema para crear respuesta a encuesta"""
    pregunta_id: str
    respuesta: str

class RespuestaEncuestaResponse(BaseModel):
    """Schema para respuesta de respuesta a encuesta"""
    id: str
    encuesta_id: str
    pregunta_id: str
    usuario_id: str
    respuesta: str
    fecha_respuesta: datetime

# ============= SCHEMAS DE RETOS =============

class RetoCreate(BaseModel):
    """Schema para crear reto"""
    titulo: str = Field(..., min_length=5, max_length=200)
    descripcion: str = Field(..., min_length=10, max_length=1000)
    tipo: str = Field(..., pattern="^(estudio|juego|equilibrio)$")
    objetivo: str
    duracion_dias: int = Field(..., ge=1, le=365)
    puntos: int = Field(10, ge=1, le=1000)

class RetoResponse(BaseModel):
    """Schema para respuesta de reto"""
    id: str
    titulo: str
    descripcion: str
    tipo: str
    objetivo: str
    duracion_dias: int
    puntos: int
    activo: bool
    fecha_creacion: datetime

class ParticipacionRetoCreate(BaseModel):
    """Schema para participar en reto"""
    reto_id: str

class ActualizarProgresoReto(BaseModel):
    """Schema para actualizar progreso de reto"""
    progreso: int = Field(..., ge=0, le=100)

class ParticipacionRetoResponse(BaseModel):
    """Schema para respuesta de participación en reto"""
    id: str
    reto_id: str
    usuario_id: str
    fecha_inicio: datetime
    progreso: int
    completado: bool
    fecha_completado: Optional[datetime]

# ============= SCHEMAS DE ALERTAS =============

class AlertaCreate(BaseModel):
    """Schema para crear alerta"""
    usuario_id: str
    tipo: str = Field(..., pattern="^(exceso_juego|bajo_estudio|emocional)$")
    titulo: str
    mensaje: str
    prioridad: str = Field(..., pattern="^(baja|media|alta)$")

class AlertaResponse(BaseModel):
    """Schema para respuesta de alerta"""
    id: str
    usuario_id: str
    tipo: str
    titulo: str
    mensaje: str
    prioridad: str
    leida: bool
    fecha_creacion: datetime
    fecha_lectura: Optional[datetime]

# ============= SCHEMAS DE REPORTES =============

class ReporteRequest(BaseModel):
    """Schema para solicitar reporte"""
    periodo: str = Field(..., pattern="^(semanal|mensual|anual)$")
    fecha_inicio: Optional[datetime] = None
    fecha_fin: Optional[datetime] = None

class ReporteResponse(BaseModel):
    """Schema para respuesta de reporte"""
    id: str
    usuario_id: str
    periodo: str
    fecha_inicio: datetime
    fecha_fin: datetime
    datos: dict
    fecha_generacion: datetime

# ============= SCHEMAS GENERALES =============

class MensajeResponse(BaseModel):
    """Schema para mensajes de respuesta"""
    mensaje: str
    codigo: Optional[int] = None

class VerificarOTP(BaseModel):
    """Schema para verificar OTP"""
    otp: str = Field(..., min_length=6, max_length=6, pattern="^[0-9]{6}$")

class ErrorResponse(BaseModel):
    """Schema para respuestas de error"""
    detalle: str
    codigo: Optional[int] = None
