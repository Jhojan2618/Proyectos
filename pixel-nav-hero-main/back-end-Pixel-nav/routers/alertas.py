from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional
from datetime import datetime
from bson import ObjectId

from database import get_collection
from schemas import AlertaCreate, AlertaResponse, MensajeResponse
from auth import obtener_usuario_actual, obtener_usuario_admin

router = APIRouter(
    prefix="/alertas",
    tags=["Alertas"]
)

@router.post("", response_model=AlertaResponse, status_code=status.HTTP_201_CREATED)
async def crear_alerta(
    alerta: AlertaCreate,
    admin: dict = Depends(obtener_usuario_admin)
):
    """
    Crear una nueva alerta (solo administradores o sistema automático).
    """
    alertas_collection = await get_collection("alertas")
    usuarios_collection = await get_collection("usuarios")
    
    # Verificar que el usuario existe
    try:
        usuario = await usuarios_collection.find_one({"_id": ObjectId(alerta.usuario_id)})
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
    
    alerta_dict = {
        **alerta.dict(),
        "leida": False,
        "fecha_creacion": datetime.utcnow(),
        "fecha_lectura": None
    }
    
    resultado = await alertas_collection.insert_one(alerta_dict)
    nueva_alerta = await alertas_collection.find_one({"_id": resultado.inserted_id})
    
    return AlertaResponse(
        id=str(nueva_alerta["_id"]),
        usuario_id=nueva_alerta["usuario_id"],
        tipo=nueva_alerta["tipo"],
        titulo=nueva_alerta["titulo"],
        mensaje=nueva_alerta["mensaje"],
        prioridad=nueva_alerta["prioridad"],
        leida=nueva_alerta["leida"],
        fecha_creacion=nueva_alerta["fecha_creacion"],
        fecha_lectura=nueva_alerta.get("fecha_lectura")
    )

@router.get("/mis-alertas", response_model=List[AlertaResponse])
async def listar_mis_alertas(
    leida: Optional[bool] = None,
    tipo: Optional[str] = Query(None, pattern="^(exceso_juego|bajo_estudio|emocional)$"),
    usuario_id: Optional[str] = Query(None, description="ID del usuario para padres que quieren ver alertas de sus hijos"),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar todas las alertas del usuario actual.
    
    - **leida**: Filtrar por alertas leídas/no leídas (opcional)
    - **tipo**: Filtrar por tipo de alerta (opcional)
    - **usuario_id**: Para padres, permite ver alertas de un hijo específico (opcional)
    """
    alertas_collection = await get_collection("alertas")
    
    # Determinar el usuario_id objetivo
    target_usuario_id = usuario_actual["_id"]
    
    # Si se proporciona usuario_id y el usuario actual es padre, verificar permisos
    if usuario_id:
        if usuario_actual["rol"] == "padre":
            # Verificar que el usuario_id pertenece a los hijos del padre
            if usuario_id not in usuario_actual.get("hijos_ids", []):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="No tienes permisos para ver las alertas de este usuario"
                )
            target_usuario_id = usuario_id
        elif usuario_actual["rol"] == "admin":
            # Los admins pueden ver alertas de cualquier usuario
            target_usuario_id = usuario_id
        else:
            # Otros roles solo pueden ver sus propias alertas
            if usuario_id != usuario_actual["_id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="No tienes permisos para ver las alertas de este usuario"
                )
            target_usuario_id = usuario_id
    
    filtro = {"usuario_id": target_usuario_id}
    if leida is not None:
        filtro["leida"] = leida
    if tipo:
        filtro["tipo"] = tipo
    
    cursor = alertas_collection.find(filtro).sort("fecha_creacion", -1).skip(skip).limit(limit)
    alertas = await cursor.to_list(length=limit)
    
    return [
        AlertaResponse(
            id=str(alerta["_id"]),
            usuario_id=alerta["usuario_id"],
            tipo=alerta["tipo"],
            titulo=alerta["titulo"],
            mensaje=alerta["mensaje"],
            prioridad=alerta["prioridad"],
            leida=alerta["leida"],
            fecha_creacion=alerta["fecha_creacion"],
            fecha_lectura=alerta.get("fecha_lectura")
        )
        for alerta in alertas
    ]

@router.get("/{alerta_id}", response_model=AlertaResponse)
async def obtener_alerta(
    alerta_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener detalles de una alerta específica.
    """
    alertas_collection = await get_collection("alertas")
    
    try:
        alerta = await alertas_collection.find_one({"_id": ObjectId(alerta_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de alerta inválido"
        )
    
    if not alerta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alerta no encontrada"
        )
    
    # Verificar que la alerta pertenece al usuario actual (excepto admin)
    if usuario_actual["rol"] != "admin" and alerta["usuario_id"] != usuario_actual["_id"]:
        # Los padres pueden ver alertas de sus hijos
        if usuario_actual["rol"] == "padre":
            if alerta["usuario_id"] not in usuario_actual.get("hijos_ids", []):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="No tienes permisos para ver esta alerta"
                )
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos para ver esta alerta"
            )
    
    return AlertaResponse(
        id=str(alerta["_id"]),
        usuario_id=alerta["usuario_id"],
        tipo=alerta["tipo"],
        titulo=alerta["titulo"],
        mensaje=alerta["mensaje"],
        prioridad=alerta["prioridad"],
        leida=alerta["leida"],
        fecha_creacion=alerta["fecha_creacion"],
        fecha_lectura=alerta.get("fecha_lectura")
    )

@router.put("/{alerta_id}/marcar-leida", response_model=MensajeResponse)
async def marcar_alerta_leida(
    alerta_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Marcar una alerta como leída.
    """
    alertas_collection = await get_collection("alertas")
    
    try:
        alerta = await alertas_collection.find_one({"_id": ObjectId(alerta_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de alerta inválido"
        )
    
    if not alerta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alerta no encontrada"
        )
    
    # Verificar que la alerta pertenece al usuario actual
    if alerta["usuario_id"] != usuario_actual["_id"] and usuario_actual["rol"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para modificar esta alerta"
        )
    
    resultado = await alertas_collection.update_one(
        {"_id": ObjectId(alerta_id)},
        {
            "$set": {
                "leida": True,
                "fecha_lectura": datetime.utcnow()
            }
        }
    )
    
    if resultado.modified_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo marcar la alerta como leída"
        )
    
    return MensajeResponse(
        mensaje="Alerta marcada como leída",
        codigo=status.HTTP_200_OK
    )

@router.put("/marcar-todas-leidas", response_model=MensajeResponse)
async def marcar_todas_alertas_leidas(
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Marcar todas las alertas del usuario como leídas.
    """
    alertas_collection = await get_collection("alertas")
    
    resultado = await alertas_collection.update_many(
        {
            "usuario_id": usuario_actual["_id"],
            "leida": False
        },
        {
            "$set": {
                "leida": True,
                "fecha_lectura": datetime.utcnow()
            }
        }
    )
    
    return MensajeResponse(
        mensaje=f"{resultado.modified_count} alertas marcadas como leídas",
        codigo=status.HTTP_200_OK
    )

@router.delete("/{alerta_id}", response_model=MensajeResponse)
async def eliminar_alerta(
    alerta_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Eliminar una alerta.
    """
    alertas_collection = await get_collection("alertas")
    
    try:
        alerta = await alertas_collection.find_one({"_id": ObjectId(alerta_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de alerta inválido"
        )
    
    if not alerta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alerta no encontrada"
        )
    
    # Verificar que la alerta pertenece al usuario actual o es admin
    if alerta["usuario_id"] != usuario_actual["_id"] and usuario_actual["rol"] != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para eliminar esta alerta"
        )
    
    resultado = await alertas_collection.delete_one({"_id": ObjectId(alerta_id)})
    
    if resultado.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo eliminar la alerta"
        )
    
    return MensajeResponse(
        mensaje="Alerta eliminada exitosamente",
        codigo=status.HTTP_200_OK
    )

@router.get("/usuario/{usuario_id}", response_model=List[AlertaResponse])
async def listar_alertas_usuario(
    usuario_id: str,
    leida: Optional[bool] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar alertas de un usuario específico (para padres/tutores/admin).
    
    - Los padres solo pueden ver alertas de sus hijos
    - Los administradores pueden ver alertas de cualquier usuario
    """
    # Verificar permisos
    if usuario_actual["rol"] not in ["admin", "padre"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para ver alertas de otros usuarios"
        )
    
    if usuario_actual["rol"] == "padre":
        if usuario_id not in usuario_actual.get("hijos_ids", []):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Solo puedes ver alertas de tus hijos"
            )
    
    alertas_collection = await get_collection("alertas")
    
    filtro = {"usuario_id": usuario_id}
    if leida is not None:
        filtro["leida"] = leida
    
    cursor = alertas_collection.find(filtro).sort("fecha_creacion", -1).skip(skip).limit(limit)
    alertas = await cursor.to_list(length=limit)
    
    return [
        AlertaResponse(
            id=str(alerta["_id"]),
            usuario_id=alerta["usuario_id"],
            tipo=alerta["tipo"],
            titulo=alerta["titulo"],
            mensaje=alerta["mensaje"],
            prioridad=alerta["prioridad"],
            leida=alerta["leida"],
            fecha_creacion=alerta["fecha_creacion"],
            fecha_lectura=alerta.get("fecha_lectura")
        )
        for alerta in alertas
    ]

@router.get("/estadisticas/resumen", response_model=dict)
async def obtener_estadisticas_alertas(
    usuario_id: Optional[str] = Query(None, description="ID del usuario para padres que quieren ver estadísticas de sus hijos"),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener estadísticas de alertas del usuario actual o de un hijo (para padres).
    """
    alertas_collection = await get_collection("alertas")
    
    # Determinar el usuario_id objetivo
    target_usuario_id = usuario_actual["_id"]
    
    # Si se proporciona usuario_id y el usuario actual es padre, verificar permisos
    if usuario_id:
        if usuario_actual["rol"] == "padre":
            # Verificar que el usuario_id pertenece a los hijos del padre
            if usuario_id not in usuario_actual.get("hijos_ids", []):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="No tienes permisos para ver las estadísticas de este usuario"
                )
            target_usuario_id = usuario_id
        elif usuario_actual["rol"] == "admin":
            # Los admins pueden ver estadísticas de cualquier usuario
            target_usuario_id = usuario_id
        else:
            # Otros roles solo pueden ver sus propias estadísticas
            if usuario_id != usuario_actual["_id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="No tienes permisos para ver las estadísticas de este usuario"
                )
            target_usuario_id = usuario_id
    
    total_alertas = await alertas_collection.count_documents({"usuario_id": target_usuario_id})
    alertas_no_leidas = await alertas_collection.count_documents({
        "usuario_id": target_usuario_id,
        "leida": False
    })
    alertas_alta_prioridad = await alertas_collection.count_documents({
        "usuario_id": target_usuario_id,
        "prioridad": "alta",
        "leida": False
    })
    
    # Contar por tipo
    cursor_exceso = alertas_collection.find({
        "usuario_id": target_usuario_id,
        "tipo": "exceso_juego"
    })
    alertas_exceso = await cursor_exceso.to_list(length=1000)
    
    cursor_bajo_estudio = alertas_collection.find({
        "usuario_id": target_usuario_id,
        "tipo": "bajo_estudio"
    })
    alertas_bajo_estudio = await cursor_bajo_estudio.to_list(length=1000)
    
    cursor_emocional = alertas_collection.find({
        "usuario_id": target_usuario_id,
        "tipo": "emocional"
    })
    alertas_emocional = await cursor_emocional.to_list(length=1000)
    
    return {
        "total": total_alertas,
        "no_leidas": alertas_no_leidas,
        "alta_prioridad": alertas_alta_prioridad,
        "por_tipo": {
            "exceso_juego": len(alertas_exceso),
            "bajo_estudio": len(alertas_bajo_estudio),
            "emocional": len(alertas_emocional)
        }
    }
