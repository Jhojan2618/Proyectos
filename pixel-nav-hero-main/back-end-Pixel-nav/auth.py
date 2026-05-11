from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from bson import ObjectId
import os
from dotenv import load_dotenv

from database import get_collection
from schemas import TokenData

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY") # clave secreta para firmar el token JWT
ALGORITHM = os.getenv("ALGORITHM", "HS256") # algoritmo de encriptación JWT
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 30)) # permite configurar el tiempo de expiración del token

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto") # contexto de encriptación de contraseñas
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login") # esquema OAuth2 para obtener el token JWT

def verificar_password(password_plano: str, password_hash: str) -> bool: # esta función verifica si la contraseña proporcionada coincide con el hash almacenado
    return pwd_context.verify(password_plano[:72], password_hash)

def hash_password(password: str) -> str: # esta función genera un hash de la contraseña proporcionada
    print(f"LO QUE ESTOY RECIBIENDO ES: {password}")  #
    return pwd_context.hash(password[:72])

def crear_access_token(data: dict, expires_delta: Optional[timedelta] = None): # esta función crea un token de acceso JWT
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def obtener_usuario_actual(token: str = Depends(oauth2_scheme)): # esta función obtiene el usuario actual desde el token JWT
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No se pudieron validar las credenciales",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        rol: str = payload.get("rol")
        if email is None:
            raise credentials_exception
        token_data = TokenData(email=email, rol=rol)
    except JWTError:
        raise credentials_exception
    
    usuarios_collection = await get_collection("usuarios")
    usuario = await usuarios_collection.find_one({"email": token_data.email})
    
    if usuario is None:
        raise credentials_exception
    
    if not usuario.get("activo", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Usuario inactivo"
        )
    
    # Convertir ObjectId a string
    usuario["_id"] = str(usuario["_id"])
    return usuario

async def verificar_rol(roles_permitidos: list): # Decorador para verificar roles de usuario
    async def verificador(usuario: dict = Depends(obtener_usuario_actual)):
        if usuario["rol"] not in roles_permitidos:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos para acceder a este recurso"
            )
        return usuario
    return verificador

async def obtener_usuario_admin(usuario: dict = Depends(obtener_usuario_actual)): # Verificar que el usuario sea admin
    if usuario["rol"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requieren permisos de administrador"
        )
    return usuario

async def obtener_usuario_padre_o_admin(usuario: dict = Depends(obtener_usuario_actual)): # Verificar que el usuario sea padre o admin
    if usuario["rol"] not in ["padre", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requieren permisos de padre o administrador"
        )
    return usuario

async def obtener_usuario_docente_o_admin(usuario: dict = Depends(obtener_usuario_actual)): # Verificar que el usuario sea docente o admin
    if usuario["rol"] not in ["docente", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requieren permisos de docente o administrador"
        )
    return usuario

def usuario_to_dict(usuario) -> dict: # Convertir usuario de MongoDB a diccionario
    if usuario:
        usuario["id"] = str(usuario.pop("_id"))
        return usuario
    return None
