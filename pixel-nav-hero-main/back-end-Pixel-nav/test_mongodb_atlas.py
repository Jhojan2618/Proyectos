"""
Script para probar la conexión a MongoDB Atlas
Ejecutar: python test_mongodb_atlas.py
"""
import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.server_api import ServerApi
import os
from dotenv import load_dotenv

load_dotenv()

async def test_connection():
    """Probar conexión a MongoDB Atlas"""
    
    MONGODB_URL = os.getenv("MONGODB_URL")
    DATABASE_NAME = os.getenv("DATABASE_NAME")
    
    print("=" * 60)
    print("🧪 Probando conexión a MongoDB Atlas")
    print("=" * 60)
    print(f"\n📍 URL (parcial): {MONGODB_URL[:30]}...")
    print(f"📦 Base de datos: {DATABASE_NAME}\n")
    
    try:
        # Intentar conectar
        print("⏳ Conectando...")
        client = AsyncIOMotorClient(MONGODB_URL, server_api=ServerApi('1'))
        
        # Verificar conexión con ping
        await client.admin.command('ping')
        print("✅ ¡Conexión exitosa a MongoDB Atlas!")
        
        # Listar bases de datos
        print("\n📊 Bases de datos disponibles:")
        db_list = await client.list_database_names()
        for db_name in db_list:
            print(f"   - {db_name}")
        
        # Intentar acceder a la base de datos específica
        db = client[DATABASE_NAME]
        
        # Listar colecciones (si existen)
        collections = await db.list_collection_names()
        print(f"\n📁 Colecciones en '{DATABASE_NAME}':")
        if collections:
            for coll in collections:
                count = await db[coll].count_documents({})
                print(f"   - {coll}: {count} documentos")
        else:
            print("   (No hay colecciones aún)")
        
        # Insertar documento de prueba
        print("\n🧪 Probando escritura...")
        test_collection = db['_test_connection']
        result = await test_collection.insert_one({
            "test": True,
            "message": "Conexión exitosa desde test_mongodb_atlas.py"
        })
        print(f"✅ Documento de prueba insertado con ID: {result.inserted_id}")
        
        # Leer el documento
        print("\n🧪 Probando lectura...")
        doc = await test_collection.find_one({"test": True})
        print(f"✅ Documento leído: {doc['message']}")
        
        # Eliminar colección de prueba
        await test_collection.drop()
        print("🗑️  Colección de prueba eliminada")
        
        # Cerrar conexión
        client.close()
        
        print("\n" + "=" * 60)
        print("✅ TODAS LAS PRUEBAS PASARON EXITOSAMENTE")
        print("=" * 60)
        print("\n✨ Tu API está lista para usar MongoDB Atlas!")
        print("👉 Puedes ejecutar: python main.py\n")
        
        return True
        
    except Exception as e:
        print("\n" + "=" * 60)
        print("❌ ERROR DE CONEXIÓN")
        print("=" * 60)
        print(f"\n{str(e)}\n")
        
        print("🔍 POSIBLES SOLUCIONES:\n")
        print("1. Verifica que tu connection string sea correcto en .env")
        print("2. Asegúrate de que tu IP esté en la whitelist de MongoDB Atlas")
        print("   → Ve a Network Access en Atlas y agrega tu IP")
        print("3. Verifica que tu usuario y contraseña sean correctos")
        print("4. Si tu contraseña tiene caracteres especiales, codifícala:")
        print("   → Usa urllib.parse.quote_plus('tu_password')")
        print("5. Verifica que tu cluster esté activo en MongoDB Atlas")
        print()
        
        return False

if __name__ == "__main__":
    success = asyncio.run(test_connection())
    exit(0 if success else 1)
