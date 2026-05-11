"""
Script para inicializar la base de datos MongoDB con índices y datos iniciales.
Ejecutar: python init_db.py
"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime
from auth import hash_password
import os
from dotenv import load_dotenv

load_dotenv()

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "videojuegos_db")

async def create_indexes():  # Crear índices en las colecciones para mejorar el rendimiento
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DATABASE_NAME]
    
    print("📊 Creando índices en MongoDB...")
    
    # Índices para usuarios
    await db.usuarios.create_index("email", unique=True)
    await db.usuarios.create_index("rol")
    print("✅ Índices creados en 'usuarios'")
    
    # Índices para configuraciones
    await db.configuraciones.create_index("usuario_id")
    print("✅ Índices creados en 'configuraciones'")
    
    # Índices para registros de actividad
    await db.registros_actividad.create_index([("usuario_id", 1), ("fecha", -1)])
    await db.registros_actividad.create_index("fecha")
    print("✅ Índices creados en 'registros_actividad'")
    
    # Índices para encuestas
    await db.encuestas.create_index("activa")
    await db.encuestas.create_index("tipo")
    print("✅ Índices creados en 'encuestas'")
    
    # Índices para preguntas
    await db.preguntas.create_index([("encuesta_id", 1), ("orden", 1)])
    print("✅ Índices creados en 'preguntas'")
    
    # Índices para respuestas
    await db.respuestas_encuestas.create_index([("encuesta_id", 1), ("usuario_id", 1)])
    await db.respuestas_encuestas.create_index("pregunta_id")
    print("✅ Índices creados en 'respuestas_encuestas'")
    
    # Índices para retos
    await db.retos.create_index("activo")
    await db.retos.create_index("tipo")
    print("✅ Índices creados en 'retos'")
    
    # Índices para participaciones en retos
    await db.participaciones_retos.create_index([("usuario_id", 1), ("completado", 1)])
    await db.participaciones_retos.create_index([("reto_id", 1), ("completado", 1)])
    print("✅ Índices creados en 'participaciones_retos'")
    
    # Índices para alertas
    await db.alertas.create_index([("usuario_id", 1), ("leida", 1)])
    await db.alertas.create_index("fecha_creacion")
    await db.alertas.create_index("prioridad")
    print("✅ Índices creados en 'alertas'")
    
    # Índices para reportes
    await db.reportes.create_index([("usuario_id", 1), ("fecha_generacion", -1)])
    await db.reportes.create_index("periodo")
    print("✅ Índices creados en 'reportes'")
    
    client.close()
    print("✅ Todos los índices creados exitosamente")

async def create_admin_user():  # Crear un usuario administrador por defecto
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DATABASE_NAME]
    
    print("\n👤 Creando usuario administrador...")
    
    # Verificar si ya existe un admin
    admin_exists = await db.usuarios.find_one({"rol": "admin"})
    
    if admin_exists:
        print("⚠️  Ya existe un usuario administrador")
        client.close()
        return
    
    # Crear usuario admin
    admin_user = {
        "nombre": "Administrador",
        "email": "admin@videojuegos.com",
        "password_hash": hash_password("Admin123!"),
        "rol": "admin",
        "activo": True,
        "verificado": True,
        "fecha_registro": datetime.utcnow(),
        "fecha_actualizacion": datetime.utcnow(),
        "hijos_ids": [],
        "estudiantes_ids": []
    }
    
    result = await db.usuarios.insert_one(admin_user)
    print(f"✅ Usuario administrador creado")
    print(f"   Email: admin@videojuegos.com")
    print(f"   Password: Admin123!")
    print(f"   ⚠️  IMPORTANTE: Cambiar la contraseña después del primer inicio de sesión")
    
    client.close()

async def create_sample_data():  # Crear datos de ejemplo para pruebas
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DATABASE_NAME]
    
    print("\n📝 Creando datos de ejemplo...")
    
    # Crear encuesta de ejemplo
    encuesta_emocional = {
        "titulo": "Encuesta de Bienestar Emocional Semanal",
        "descripcion": "Evaluación del estado emocional y su relación con el uso de videojuegos",
        "tipo": "emocional",
        "activa": True,
        "fecha_creacion": datetime.utcnow(),
        "fecha_actualizacion": datetime.utcnow()
    }
    
    encuesta_result = await db.encuestas.insert_one(encuesta_emocional)
    encuesta_id = str(encuesta_result.inserted_id)
    print("✅ Encuesta de ejemplo creada")
    
    # Crear preguntas de ejemplo
    preguntas = [
        {
            "encuesta_id": encuesta_id,
            "texto": "¿Cómo te has sentido emocionalmente esta semana?",
            "tipo_respuesta": "multiple",
            "opciones": ["Muy bien", "Bien", "Regular", "Mal", "Muy mal"],
            "orden": 1,
            "obligatoria": True,
            "fecha_creacion": datetime.utcnow()
        },
        {
            "encuesta_id": encuesta_id,
            "texto": "¿Cuántas horas promedio jugaste videojuegos por día esta semana?",
            "tipo_respuesta": "texto",
            "opciones": [],
            "orden": 2,
            "obligatoria": True,
            "fecha_creacion": datetime.utcnow()
        },
        {
            "encuesta_id": encuesta_id,
            "texto": "¿Sientes que los videojuegos afectaron tu rendimiento académico?",
            "tipo_respuesta": "si_no",
            "opciones": ["Sí", "No"],
            "orden": 3,
            "obligatoria": True,
            "fecha_creacion": datetime.utcnow()
        }
    ]
    
    await db.preguntas.insert_many(preguntas)
    print("✅ Preguntas de ejemplo creadas")
    
    # Crear retos de ejemplo
    retos = [
        {
            "titulo": "Semana del Equilibrio",
            "descripcion": "Mantén un balance saludable estudiando más horas que jugando durante 7 días",
            "tipo": "equilibrio",
            "objetivo": "Estudiar más horas que jugar durante 7 días consecutivos",
            "duracion_dias": 7,
            "puntos": 50,
            "activo": True,
            "fecha_creacion": datetime.utcnow()
        },
        {
            "titulo": "Maratón de Estudio",
            "descripcion": "Dedica al menos 3 horas diarias al estudio durante 5 días",
            "tipo": "estudio",
            "objetivo": "Estudiar 3+ horas diarias por 5 días",
            "duracion_dias": 5,
            "puntos": 40,
            "activo": True,
            "fecha_creacion": datetime.utcnow()
        },
        {
            "titulo": "Control Gamer",
            "descripcion": "Limita tu tiempo de juego a máximo 2 horas diarias durante una semana",
            "tipo": "juego",
            "objetivo": "Jugar máximo 2 horas diarias por 7 días",
            "duracion_dias": 7,
            "puntos": 45,
            "activo": True,
            "fecha_creacion": datetime.utcnow()
        }
    ]
    
    await db.retos.insert_many(retos)
    print("✅ Retos de ejemplo creados")
    
    client.close()
    print("✅ Datos de ejemplo creados exitosamente")

async def show_collections_info():  # Mostrar información de las colecciones
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DATABASE_NAME]
    
    print("\n📋 Información de las colecciones:")
    
    collections = await db.list_collection_names()
    
    for collection_name in collections:
        count = await db[collection_name].count_documents({})
        print(f"   - {collection_name}: {count} documentos")
    
    client.close()

async def main():  # Función principal
    print("=" * 60)
    print("🚀 Inicializando Base de Datos - Sistema de Videojuegos")
    print("=" * 60)
    
    try:
        # Crear índices
        await create_indexes()
        
        # Crear usuario administrador
        await create_admin_user()
        
        # Crear datos de ejemplo
        respuesta = input("\n¿Deseas crear datos de ejemplo? (s/n): ")
        if respuesta.lower() == 's':
            await create_sample_data()
        
        # Mostrar información
        await show_collections_info()
        
        print("\n" + "=" * 60)
        print("✅ Inicialización completada exitosamente")
        print("=" * 60)
        print("\n📚 Puedes iniciar la aplicación con: python main.py")
        print("📖 Documentación disponible en: http://localhost:8000/docs")
        
    except Exception as e:
        print(f"\n❌ Error durante la inicialización: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
