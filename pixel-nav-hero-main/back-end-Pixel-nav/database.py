from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.server_api import ServerApi
import os
from dotenv import load_dotenv

load_dotenv()

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "videojuegos_db")

class Database:
    client= AsyncIOMotorClient(MONGODB_URL, tlsAllowInvalidCertificates=True)
    
db = Database()

async def get_database():
    return db.client[DATABASE_NAME]

async def connect_to_mongo(): # Conectar a MongoDB
    db.client = AsyncIOMotorClient(
        MONGODB_URL, 
        server_api=ServerApi('1'),
        tlsAllowInvalidCertificates=True  # Para desarrollo con certificados auto-firmados
    )
    try:
        # Verificar la conexión
        await db.client.admin.command('ping')
        print("✅ Conexión exitosa a MongoDB")
    except Exception as e:
        print(f"❌ Error al conectar a MongoDB: {e}")

async def close_mongo_connection(): # Cerrar conexión a MongoDB
    db.client.close()
    print("🔌 Conexión a MongoDB cerrada")

async def get_collection(collection_name: str): # Obtener una colección específica
    database = await get_database()
    return database[collection_name]
