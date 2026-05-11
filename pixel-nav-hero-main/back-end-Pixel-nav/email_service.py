import os
from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
from typing import Optional
import secrets
import random
from datetime import datetime, timedelta
from database import get_collection

# Configuración de email desde variables de entorno
mail_config = ConnectionConfig(
    MAIL_USERNAME=os.getenv("MAIL_USERNAME", ""),
    MAIL_PASSWORD=os.getenv("MAIL_PASSWORD", ""),
    MAIL_FROM=os.getenv("MAIL_FROM", "noreply@teengaminghub.com"),
    MAIL_PORT=int(os.getenv("MAIL_PORT", "587")),
    MAIL_SERVER=os.getenv("MAIL_SERVER", "smtp.gmail.com"),
    MAIL_FROM_NAME=os.getenv("MAIL_FROM_NAME", "Teen Gaming Hub"),
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True,
    VALIDATE_CERTS=True
)

fastmail = FastMail(mail_config)

async def generar_otp() -> str:
    """Genera un código OTP de 6 dígitos"""
    return str(random.randint(100000, 999999))

async def guardar_otp(email: str, otp: str) -> None:
    """Guarda el OTP en la base de datos con expiración de 10 minutos"""
    tokens_collection = await get_collection("tokens_verificacion")
    
    # Eliminar OTPs anteriores del mismo email
    await tokens_collection.delete_many({"email": email})
    
    # Guardar nuevo OTP con expiración de 10 minutos
    await tokens_collection.insert_one({
        "email": email,
        "otp": otp,
        "fecha_creacion": datetime.utcnow(),
        "fecha_expiracion": datetime.utcnow() + timedelta(minutes=10),
        "usado": False,
        "intentos": 0
    })

async def verificar_otp(email: str, otp: str) -> bool:
    """Verifica si el OTP es válido para el email dado"""
    tokens_collection = await get_collection("tokens_verificacion")
    
    otp_doc = await tokens_collection.find_one({
        "email": email,
        "otp": otp,
        "usado": False
    })
    
    if not otp_doc:
        # Incrementar intentos fallidos
        await tokens_collection.update_one(
            {"email": email, "usado": False},
            {"$inc": {"intentos": 1}}
        )
        return False
    
    # Verificar si el OTP ha expirado
    if datetime.utcnow() > otp_doc["fecha_expiracion"]:
        return False
    
    # Verificar intentos (máximo 5 intentos)
    if otp_doc.get("intentos", 0) >= 5:
        return False
    
    return True

async def marcar_otp_como_usado(email: str) -> None:
    """Marca el OTP como usado"""
    tokens_collection = await get_collection("tokens_verificacion")
    await tokens_collection.update_one(
        {"email": email, "usado": False},
        {"$set": {"usado": True}}
    )

async def enviar_otp_email(email: str, nombre: str, otp: str) -> None:
    """Envía un email con código OTP al usuario"""
    
    # SIEMPRE mostrar el OTP en la consola para desarrollo
    print("\n" + "="*50)
    print(f"📧 OTP DE VERIFICACIÓN")
    print(f"Email: {email}")
    print(f"Nombre: {nombre}")
    print(f"🔢 CÓDIGO OTP: {otp}")
    print(f"⏰ Expira en 10 minutos")
    print("="*50 + "\n")
    
    # Contenido del email
    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <style>
            body {{
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
            }}
            .container {{
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f9f9f9;
            }}
            .header {{
                background-color: #4F46E5;
                color: white;
                padding: 20px;
                text-align: center;
                border-radius: 5px 5px 0 0;
            }}
            .content {{
                background-color: white;
                padding: 30px;
                border-radius: 0 0 5px 5px;
            }}
            .otp-code {{
                background-color: #f3f4f6;
                border: 2px dashed #4F46E5;
                padding: 20px;
                text-align: center;
                font-size: 32px;
                font-weight: bold;
                letter-spacing: 8px;
                color: #4F46E5;
                margin: 20px 0;
                border-radius: 5px;
            }}
            .footer {{
                text-align: center;
                margin-top: 20px;
                color: #666;
                font-size: 12px;
            }}
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>🎮 Teen Gaming Hub</h1>
            </div>
            <div class="content">
                <h2>¡Hola, {nombre}!</h2>
                <p>Tu código de verificación es:</p>
                <div class="otp-code">{otp}</div>
                <p>Ingresa este código en la aplicación para verificar tu cuenta.</p>
                <p><strong>Este código expirará en 10 minutos.</strong></p>
                <p>Si no solicitaste este código, puedes ignorar este email.</p>
            </div>
            <div class="footer">
                <p>© 2025 Teen Gaming Hub - Universidad Católica de Colombia</p>
            </div>
        </div>
    </body>
    </html>
    """
    
    message = MessageSchema(
        subject="Tu código de verificación - Teen Gaming Hub",
        recipients=[email],
        body=html_content,
        subtype="html"
    )
    
    try:
        await fastmail.send_message(message)
        print(f"✅ Email OTP enviado exitosamente a {email}")
    except Exception as e:
        # En desarrollo, si no hay configuración de email, mostrar OTP en consola
        print(f"⚠️ Error al enviar email (en desarrollo esto es normal): {str(e)[:100]}")
        # No lanzar excepción para que el flujo continúe en desarrollo

