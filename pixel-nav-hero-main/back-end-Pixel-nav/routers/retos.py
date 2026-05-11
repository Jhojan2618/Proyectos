from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional
from datetime import datetime, timedelta
from bson import ObjectId

from database import get_collection
from schemas import (
    RetoCreate, RetoResponse, ParticipacionRetoCreate,
    ParticipacionRetoResponse, ActualizarProgresoReto, MensajeResponse
)
from auth import obtener_usuario_actual, obtener_usuario_admin, obtener_usuario_docente_o_admin

router = APIRouter(
    prefix="/retos",
    tags=["Retos"]
)

@router.post("", response_model=RetoResponse, status_code=status.HTTP_201_CREATED)
async def crear_reto(
    reto: RetoCreate,
    usuario_actual: dict = Depends(obtener_usuario_docente_o_admin)
):
    """
    Crear un nuevo reto (administradores y docentes).
    """
    retos_collection = await get_collection("retos")
    
    reto_dict = {
        **reto.model_dump(),
        "activo": True,
        "fecha_creacion": datetime.utcnow()
    }
    
    resultado = await retos_collection.insert_one(reto_dict)
    nuevo_reto = await retos_collection.find_one({"_id": resultado.inserted_id})
    
    return RetoResponse(
        id=str(nuevo_reto["_id"]),
        titulo=nuevo_reto["titulo"],
        descripcion=nuevo_reto["descripcion"],
        tipo=nuevo_reto["tipo"],
        objetivo=nuevo_reto["objetivo"],
        duracion_dias=nuevo_reto["duracion_dias"],
        puntos=nuevo_reto["puntos"],
        activo=nuevo_reto["activo"],
        fecha_creacion=nuevo_reto["fecha_creacion"]
    )

@router.get("", response_model=List[RetoResponse])
async def listar_retos(
    activo: Optional[bool] = None,
    tipo: Optional[str] = Query(None, pattern="^(estudio|juego|equilibrio)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar todos los retos disponibles.
    
    - **activo**: Filtrar por retos activos/inactivos (opcional)
    - **tipo**: Filtrar por tipo de reto (opcional)
    """
    retos_collection = await get_collection("retos")
    
    filtro = {}
    if activo is not None:
        filtro["activo"] = activo
    if tipo:
        filtro["tipo"] = tipo
    
    cursor = retos_collection.find(filtro).skip(skip).limit(limit)
    retos = await cursor.to_list(length=limit)
    
    return [
        RetoResponse(
            id=str(reto["_id"]),
            titulo=reto["titulo"],
            descripcion=reto["descripcion"],
            tipo=reto["tipo"],
            objetivo=reto["objetivo"],
            duracion_dias=reto["duracion_dias"],
            puntos=reto["puntos"],
            activo=reto["activo"],
            fecha_creacion=reto["fecha_creacion"]
        )
        for reto in retos
    ]

@router.get("/{reto_id}", response_model=RetoResponse)
async def obtener_reto(
    reto_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener detalles de un reto específico.
    """
    retos_collection = await get_collection("retos")
    
    try:
        reto = await retos_collection.find_one({"_id": ObjectId(reto_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de reto inválido"
        )
    
    if not reto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reto no encontrado"
        )
    
    return RetoResponse(
        id=str(reto["_id"]),
        titulo=reto["titulo"],
        descripcion=reto["descripcion"],
        tipo=reto["tipo"],
        objetivo=reto["objetivo"],
        duracion_dias=reto["duracion_dias"],
        puntos=reto["puntos"],
        activo=reto["activo"],
        fecha_creacion=reto["fecha_creacion"]
    )

@router.post("/{reto_id}/participar", response_model=ParticipacionRetoResponse, status_code=status.HTTP_201_CREATED)
async def participar_en_reto(
    reto_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Inscribirse en un reto.
    """
    retos_collection = await get_collection("retos")
    participaciones_collection = await get_collection("participaciones_retos")
    
    # Verificar que el reto existe y está activo
    try:
        reto = await retos_collection.find_one({"_id": ObjectId(reto_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de reto inválido"
        )
    
    if not reto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reto no encontrado"
        )
    
    if not reto.get("activo", False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este reto no está activo"
        )
    
    # Verificar que el usuario no esté ya participando en este reto
    participacion_existente = await participaciones_collection.find_one({
        "reto_id": reto_id,
        "usuario_id": usuario_actual["_id"],
        "completado": False
    })
    
    if participacion_existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya estás participando en este reto"
        )
    
    # Crear la participación
    participacion_dict = {
        "reto_id": reto_id,
        "usuario_id": usuario_actual["_id"],
        "fecha_inicio": datetime.utcnow(),
        "fecha_fin": None,
        "progreso": 0,
        "completado": False,
        "fecha_completado": None
    }
    
    resultado = await participaciones_collection.insert_one(participacion_dict)
    nueva_participacion = await participaciones_collection.find_one({"_id": resultado.inserted_id})
    
    return ParticipacionRetoResponse(
        id=str(nueva_participacion["_id"]),
        reto_id=nueva_participacion["reto_id"],
        usuario_id=nueva_participacion["usuario_id"],
        fecha_inicio=nueva_participacion["fecha_inicio"],
        progreso=nueva_participacion["progreso"],
        completado=nueva_participacion["completado"],
        fecha_completado=nueva_participacion.get("fecha_completado")
    )

@router.put("/{reto_id}/progreso", response_model=ParticipacionRetoResponse)
async def actualizar_progreso_reto(
    reto_id: str,
    datos: ActualizarProgresoReto,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Actualizar el progreso de un reto en el que se está participando.
    """
    participaciones_collection = await get_collection("participaciones_retos")
    
    # Buscar la participación activa del usuario en este reto
    participacion = await participaciones_collection.find_one({
        "reto_id": reto_id,
        "usuario_id": usuario_actual["_id"],
        "completado": False
    })
    
    if not participacion:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No tienes una participación activa en este reto"
        )
    
    # Actualizar el progreso
    actualizar = {
        "progreso": datos.progreso
    }
    
    # Si el progreso es 100%, marcar como completado
    if datos.progreso >= 100:
        actualizar["completado"] = True
        actualizar["fecha_completado"] = datetime.utcnow()
    
    resultado = await participaciones_collection.update_one(
        {"_id": participacion["_id"]},
        {"$set": actualizar}
    )
    
    if resultado.modified_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo actualizar el progreso"
        )
    
    participacion_actualizada = await participaciones_collection.find_one({"_id": participacion["_id"]})
    
    return ParticipacionRetoResponse(
        id=str(participacion_actualizada["_id"]),
        reto_id=participacion_actualizada["reto_id"],
        usuario_id=participacion_actualizada["usuario_id"],
        fecha_inicio=participacion_actualizada["fecha_inicio"],
        progreso=participacion_actualizada["progreso"],
        completado=participacion_actualizada["completado"],
        fecha_completado=participacion_actualizada.get("fecha_completado")
    )

@router.get("/{reto_id}/participantes", response_model=List[dict])
async def listar_participantes_reto(
    reto_id: str,
    completado: Optional[bool] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    usuario_actual: dict = Depends(obtener_usuario_docente_o_admin)
):
    """
    Listar todos los participantes de un reto (administradores y docentes).
    
    - **completado**: Filtrar por participaciones completadas/no completadas (opcional)
    """
    participaciones_collection = await get_collection("participaciones_retos")
    usuarios_collection = await get_collection("usuarios")
    
    filtro = {"reto_id": reto_id}
    if completado is not None:
        filtro["completado"] = completado
    
    cursor = participaciones_collection.find(filtro).skip(skip).limit(limit)
    participaciones = await cursor.to_list(length=limit)
    
    resultado = []
    for participacion in participaciones:
        usuario = await usuarios_collection.find_one({"_id": ObjectId(participacion["usuario_id"])})
        if usuario:
            resultado.append({
                "participacion_id": str(participacion["_id"]),
                "usuario": {
                    "id": str(usuario["_id"]),
                    "nombre": usuario["nombre"],
                    "email": usuario["email"]
                },
                "fecha_inicio": participacion["fecha_inicio"],
                "progreso": participacion["progreso"],
                "completado": participacion["completado"],
                "fecha_completado": participacion.get("fecha_completado")
            })
    
    return resultado

@router.get("/mis-retos/activos", response_model=List[dict])
async def obtener_mis_retos_activos(
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener todos los retos activos del usuario actual.
    """
    participaciones_collection = await get_collection("participaciones_retos")
    retos_collection = await get_collection("retos")
    
    cursor = participaciones_collection.find({
        "usuario_id": usuario_actual["_id"],
        "completado": False
    })
    participaciones = await cursor.to_list(length=100)
    
    resultado = []
    for participacion in participaciones:
        reto = await retos_collection.find_one({"_id": ObjectId(participacion["reto_id"])})
        if reto:
            resultado.append({
                "participacion_id": str(participacion["_id"]),
                "reto": {
                    "id": str(reto["_id"]),
                    "titulo": reto["titulo"],
                    "descripcion": reto["descripcion"],
                    "tipo": reto["tipo"],
                    "objetivo": reto["objetivo"],
                    "duracion_dias": reto["duracion_dias"],
                    "puntos": reto["puntos"]
                },
                "fecha_inicio": participacion["fecha_inicio"],
                "progreso": participacion["progreso"]
            })
    
    return resultado

@router.get("/mis-retos/completados", response_model=List[dict])
async def obtener_mis_retos_completados(
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener todos los retos completados del usuario actual.
    """
    participaciones_collection = await get_collection("participaciones_retos")
    retos_collection = await get_collection("retos")
    
    cursor = participaciones_collection.find({
        "usuario_id": usuario_actual["_id"],
        "completado": True
    }).sort("fecha_completado", -1)
    participaciones = await cursor.to_list(length=100)
    
    resultado = []
    for participacion in participaciones:
        reto = await retos_collection.find_one({"_id": ObjectId(participacion["reto_id"])})
        if reto:
            resultado.append({
                "participacion_id": str(participacion["_id"]),
                "reto": {
                    "id": str(reto["_id"]),
                    "titulo": reto["titulo"],
                    "tipo": reto["tipo"],
                    "puntos": reto["puntos"]
                },
                "fecha_inicio": participacion["fecha_inicio"],
                "fecha_completado": participacion["fecha_completado"]
            })
    
    return resultado
