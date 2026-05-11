from fastapi import FastAPI, status, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import os
from dotenv import load_dotenv

from database import connect_to_mongo, close_mongo_connection
from routers import auth, usuarios, encuestas, retos, alertas, reportes

load_dotenv()

@asynccontextmanager
async def lifespan(app: FastAPI):  # Gestionar el ciclo de vida de la aplicación
    # Startup: Conectar a MongoDB
    await connect_to_mongo()
    print("🚀 Aplicación iniciada correctamente")
    
    yield
    
    # Shutdown: Cerrar conexión a MongoDB
    await close_mongo_connection()
    print("👋 Aplicación cerrada")

# Crear la aplicación FastAPI
app = FastAPI(
    title="API Sistema de Monitoreo de Videojuegos",
    description="""
    Sistema Web para el Monitoreo y Control del Uso Excesivo de Videojuegos en Jóvenes Adolescentes.
    
    ## Características principales
    
    * **Autenticación**: Registro, login y gestión de usuarios con roles (admin, padre, estudiante, docente)
    * **Registro de Actividades**: Seguimiento diario de horas de juego y estudio
    * **Configuración**: Límites personalizados y horarios permitidos
    * **Encuestas**: Evaluación del impacto emocional y académico
    * **Retos**: Sistema de gamificación para fomentar hábitos saludables
    * **Alertas**: Notificaciones automáticas por exceso de uso
    * **Reportes**: Análisis y visualización de datos con recomendaciones
    
    ## Roles de usuario
    
    * **Admin**: Acceso completo al sistema
    * **Padre/Tutor**: Supervisión y configuración de hijos
    * **Docente**: Seguimiento de estudiantes asignados
    * **Estudiante**: Registro personal y visualización de métricas propias
    
    ## Autenticación
    
    La API utiliza JWT (JSON Web Tokens) para autenticación. Para acceder a endpoints protegidos:
    
    1. Obtener token mediante POST /auth/login
    2. Incluir el token en el header: `Authorization: Bearer <token>`
    """,
    version="1.0.0",
    contact={
        "name": "Universidad Católica de Colombia",
        "email": "marojas55@ucatolica.edu.co"
    },
    lifespan=lifespan
)

# Configurar CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8081",
        "http://localhost:3000",
        "http://127.0.0.1:8081",
        "http://127.0.0.1:3000",
        "*"  # En producción, remover esto y especificar dominios permitidos
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Handler para OPTIONS requests (preflight CORS)
@app.options("/{full_path:path}")
async def options_handler(request: Request, full_path: str):
    return JSONResponse(
        content={},
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, PATCH",
            "Access-Control-Allow-Headers": "*",
            "Access-Control-Max-Age": "3600",
        }
    )

# Incluir routers
app.include_router(auth.router)
app.include_router(usuarios.router)
app.include_router(encuestas.router)
app.include_router(retos.router)
app.include_router(alertas.router)
app.include_router(reportes.router)

@app.get("/", tags=["Root"])
async def root(): # Endpoint raíz de la API
    return {
        "mensaje": "API Sistema de Monitoreo de Videojuegos",
        "version": "1.0.0",
        "documentacion": "/docs",
        "documentacion_alternativa": "/redoc",
        "estado": "activo"
    }

@app.get("/health", tags=["Health"])
async def health_check(): # Endpoint de verificación de salud
    return {
        "status": "healthy",
        "database": "connected"
    }

# Manejador de errores global
@app.exception_handler(Exception)
async def global_exception_handler(request, exc): # Manejador global de excepciones no capturadas.
    import traceback
    print(f"❌ Error no capturado: {type(exc).__name__}: {str(exc)}")
    traceback.print_exc()
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "detalle": "Error interno del servidor",
            "tipo": str(type(exc).__name__),
            "mensaje": str(exc) if os.getenv("DEBUG") == "True" else "Contacte al administrador"
        },
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "*",
        }
    )

if __name__ == "__main__":
    import uvicorn
    
    # Configuración para desarrollo
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,  # Auto-reload en desarrollo
        log_level="info"
    )
