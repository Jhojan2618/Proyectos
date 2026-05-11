from fastapi import APIRouter, HTTPException, status, Depends, Request, Query
from fastapi.security import OAuth2PasswordRequestForm
from datetime import timedelta, datetime
from bson import ObjectId
import os

from database import get_collection
from schemas import (
    UsuarioRegistro, UsuarioLogin, Token, UsuarioResponse, 
    MensajeResponse, ActualizarRol, VerificarOTP
)
from auth import (
    hash_password, verificar_password, crear_access_token,
    obtener_usuario_actual, obtener_usuario_admin, usuario_to_dict,
    ACCESS_TOKEN_EXPIRE_MINUTES
)
from email_service import (
    generar_otp, guardar_otp,
    enviar_otp_email, verificar_otp, marcar_otp_como_usado
)

router = APIRouter(
    prefix="/auth",
    tags=["Autenticación"]
)

@router.post("/registro", response_model=MensajeResponse, status_code=status.HTTP_201_CREATED)
async def registrar_usuario(usuario: UsuarioRegistro, request: Request):
    """
    Registrar un nuevo usuario en el sistema.
    Se enviará un email de verificación al correo proporcionado.
    
    - **nombre**: Nombre completo del usuario
    - **email**: Correo electrónico único
    - **password**: Contraseña (mínimo 8 caracteres, 1 mayúscula, 1 número, 1 símbolo)
    - **rol**: padre, estudiante o docente
    - **edad**: Edad del usuario (opcional, requerido para estudiantes)
    - **grado**: Grado escolar (opcional, para estudiantes)
    """
    usuarios_collection = await get_collection("usuarios")
    
    # Verificar si el email ya existe
    usuario_existente = await usuarios_collection.find_one({"email": usuario.email})
    if usuario_existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este correo ya está registrado"
        )
    
    # Validar datos según el rol
    if usuario.rol == "estudiante" and not usuario.edad:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Los estudiantes deben proporcionar su edad"
        )
    
    # Crear el usuario
    usuario_dict = {
        "nombre": usuario.nombre,
        "email": usuario.email,
        "password_hash": hash_password(usuario.password),
        "rol": usuario.rol,
        "activo": True,
        "verificado": False,
        "fecha_registro": datetime.utcnow(),
        "fecha_actualizacion": datetime.utcnow(),
        "hijos_ids": [] if usuario.rol == "padre" else None,
        "estudiantes_ids": [] if usuario.rol == "docente" else None
    }
    
    if usuario.edad:
        usuario_dict["edad"] = usuario.edad
    if usuario.grado:
        usuario_dict["grado"] = usuario.grado
    
    resultado = await usuarios_collection.insert_one(usuario_dict)
    
    # Generar y enviar OTP de verificación
    otp = await generar_otp()
    await guardar_otp(usuario.email, otp)
    await enviar_otp_email(
        email=usuario.email,
        nombre=usuario.nombre,
        otp=otp
    )
    
    return MensajeResponse(
        mensaje=f"Usuario registrado exitosamente. Se ha enviado un email de verificación a {usuario.email}",
        codigo=status.HTTP_201_CREATED
    )

@router.post("/login", response_model=Token)
async def login(credenciales: UsuarioLogin):
    """
    Iniciar sesión y obtener token de acceso.
    
    - **email**: Email del usuario
    - **password**: Contraseña del usuario
    """
    usuarios_collection = await get_collection("usuarios")
    
    # Buscar usuario por email
    usuario = await usuarios_collection.find_one({"email": credenciales.email})
    
    if not usuario or not verificar_password(credenciales.password, usuario["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo y/o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not usuario.get("activo", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cuenta bloqueada. Contacte al administrador"
        )
    
    # Permitir login aunque no esté verificado (se mostrará alerta en dashboard)
    
    # Crear token de acceso
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = crear_access_token(
        data={"sub": usuario["email"], "rol": usuario["rol"]},
        expires_delta=access_token_expires
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        usuario={
            "id": str(usuario["_id"]),
            "nombre": usuario["nombre"],
            "email": usuario["email"],
            "rol": usuario["rol"],
            "verificado": usuario.get("verificado", False)
        }
    )

@router.get("/me", response_model=UsuarioResponse)
async def obtener_perfil(usuario_actual: dict = Depends(obtener_usuario_actual)):
    """
    Obtener información del usuario autenticado.
    """
    return UsuarioResponse(
        id=str(usuario_actual["_id"]),
        nombre=usuario_actual["nombre"],
        email=usuario_actual["email"],
        rol=usuario_actual["rol"],
        activo=usuario_actual["activo"],
        verificado=usuario_actual.get("verificado", False),
        fecha_registro=usuario_actual["fecha_registro"],
        edad=usuario_actual.get("edad"),
        grado=usuario_actual.get("grado")
    )

@router.put("/usuarios/{usuario_id}/rol", response_model=MensajeResponse)
async def actualizar_rol_usuario(
    usuario_id: str,
    datos: ActualizarRol,
    admin: dict = Depends(obtener_usuario_admin)
):
    """
    Actualizar el rol de un usuario (solo administradores).
    
    - **usuario_id**: ID del usuario a actualizar
    - **rol**: Nuevo rol (admin, padre, estudiante, docente)
    """
    usuarios_collection = await get_collection("usuarios")
    
    # Verificar que el usuario existe
    try:
        usuario = await usuarios_collection.find_one({"_id": ObjectId(usuario_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de usuario inválido"
        )
    
    if not usuario:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado"
        )
    
    # No permitir que un admin se quite sus propios privilegios
    if str(usuario["_id"]) == admin["_id"] and datos.rol != "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes quitarte tus propios privilegios de administrador"
        )
    
    # Actualizar el rol
    resultado = await usuarios_collection.update_one(
        {"_id": ObjectId(usuario_id)},
        {
            "$set": {
                "rol": datos.rol,
                "fecha_actualizacion": datetime.utcnow()
            }
        }
    )
    
    if resultado.modified_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo actualizar el rol"
        )
    
    return MensajeResponse(
        mensaje=f"Rol actualizado exitosamente a {datos.rol}",
        codigo=status.HTTP_200_OK
    )

@router.post("/logout", response_model=MensajeResponse)
async def cerrar_sesion(usuario_actual: dict = Depends(obtener_usuario_actual)):
    """
    Cerrar sesión del usuario (el token debe ser invalidado en el cliente).
    """
    return MensajeResponse(
        mensaje="Sesión cerrada exitosamente",
        codigo=status.HTTP_200_OK
    )

@router.post("/enviar-otp", response_model=MensajeResponse)
async def enviar_otp_verificacion(
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Enviar código OTP de verificación al email del usuario autenticado.
    """
    usuarios_collection = await get_collection("usuarios")
    
    email = usuario_actual["email"]
    nombre = usuario_actual["nombre"]
    
    # Verificar si ya está verificado
    if usuario_actual.get("verificado", False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Esta cuenta ya ha sido verificada"
        )
    
    # Generar y enviar OTP
    otp = await generar_otp()
    await guardar_otp(email, otp)
    print(f"\n🔄 Generando OTP para reenvío a {email}...")
    await enviar_otp_email(email=email, nombre=nombre, otp=otp)
    
    return MensajeResponse(
        mensaje=f"Se ha enviado un código OTP a {email}",
        codigo=status.HTTP_200_OK
    )

@router.post("/verificar-otp", response_model=MensajeResponse)
async def verificar_otp_codigo(
    datos: VerificarOTP,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Verificar el código OTP ingresado por el usuario.
    
    - **otp**: Código OTP de 6 dígitos recibido por email
    """
    usuarios_collection = await get_collection("usuarios")
    
    email = usuario_actual["email"]
    
    # Verificar si ya está verificado
    if usuario_actual.get("verificado", False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Esta cuenta ya ha sido verificada"
        )
    
    # Verificar el OTP
    if not await verificar_otp(email, datos.otp):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Código OTP inválido o expirado"
        )
    
    # Marcar como verificado
    await usuarios_collection.update_one(
        {"email": email},
        {
            "$set": {
                "verificado": True,
                "fecha_actualizacion": datetime.utcnow()
            }
        }
    )
    
    # Marcar el OTP como usado
    await marcar_otp_como_usado(email)
    
    return MensajeResponse(
        mensaje="Email verificado exitosamente. Tu cuenta ha sido activada.",
        codigo=status.HTTP_200_OK
    )

