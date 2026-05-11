from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional
from datetime import datetime
from bson import ObjectId

from database import get_collection
from schemas import (
    EncuestaCreate, EncuestaResponse, PreguntaCreate, PreguntaResponse,
    RespuestaEncuestaCreate, RespuestaEncuestaResponse, MensajeResponse
)
from auth import obtener_usuario_actual, obtener_usuario_admin, obtener_usuario_docente_o_admin

router = APIRouter(
    prefix="/encuestas",
    tags=["Encuestas"]
)

@router.post("", response_model=EncuestaResponse, status_code=status.HTTP_201_CREATED)
async def crear_encuesta(
    encuesta: EncuestaCreate,
    usuario_actual: dict = Depends(obtener_usuario_docente_o_admin)
):
    """
    Crear una nueva encuesta (administradores y docentes).
    """
    encuestas_collection = await get_collection("encuestas")
    
    encuesta_dict = {
        **encuesta.model_dump(),
        "fecha_creacion": datetime.utcnow(),
        "fecha_actualizacion": datetime.utcnow()
    }
    
    resultado = await encuestas_collection.insert_one(encuesta_dict)
    nueva_encuesta = await encuestas_collection.find_one({"_id": resultado.inserted_id})
    
    return EncuestaResponse(
        id=str(nueva_encuesta["_id"]),
        titulo=nueva_encuesta["titulo"],
        descripcion=nueva_encuesta.get("descripcion"),
        tipo=nueva_encuesta["tipo"],
        activa=nueva_encuesta["activa"],
        fecha_creacion=nueva_encuesta["fecha_creacion"]
    )

@router.get("", response_model=List[EncuestaResponse])
async def listar_encuestas(
    activa: Optional[bool] = None,
    tipo: Optional[str] = Query(None, pattern="^(emocional|academico|habitos)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar todas las encuestas disponibles.
    
    - **activa**: Filtrar por encuestas activas/inactivas (opcional)
    - **tipo**: Filtrar por tipo de encuesta (opcional)
    """
    encuestas_collection = await get_collection("encuestas")
    
    filtro = {}
    if activa is not None:
        filtro["activa"] = activa
    if tipo:
        filtro["tipo"] = tipo
    
    cursor = encuestas_collection.find(filtro).skip(skip).limit(limit)
    encuestas = await cursor.to_list(length=limit)
    
    return [
        EncuestaResponse(
            id=str(encuesta["_id"]),
            titulo=encuesta["titulo"],
            descripcion=encuesta.get("descripcion"),
            tipo=encuesta["tipo"],
            activa=encuesta["activa"],
            fecha_creacion=encuesta["fecha_creacion"]
        )
        for encuesta in encuestas
    ]

@router.get("/{encuesta_id}", response_model=EncuestaResponse)
async def obtener_encuesta(
    encuesta_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener detalles de una encuesta específica.
    """
    encuestas_collection = await get_collection("encuestas")
    
    try:
        encuesta = await encuestas_collection.find_one({"_id": ObjectId(encuesta_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de encuesta inválido"
        )
    
    if not encuesta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Encuesta no encontrada"
        )
    
    return EncuestaResponse(
        id=str(encuesta["_id"]),
        titulo=encuesta["titulo"],
        descripcion=encuesta.get("descripcion"),
        tipo=encuesta["tipo"],
        activa=encuesta["activa"],
        fecha_creacion=encuesta["fecha_creacion"]
    )

# ============= PREGUNTAS DE ENCUESTA =============

@router.post("/{encuesta_id}/preguntas", response_model=PreguntaResponse, status_code=status.HTTP_201_CREATED)
async def crear_pregunta(
    encuesta_id: str,
    pregunta: PreguntaCreate,
    usuario_actual: dict = Depends(obtener_usuario_docente_o_admin)
):
    """
    Crear una nueva pregunta en una encuesta (administradores y docentes).
    """
    encuestas_collection = await get_collection("encuestas")
    preguntas_collection = await get_collection("preguntas")
    
    # Verificar que la encuesta existe
    try:
        encuesta = await encuestas_collection.find_one({"_id": ObjectId(encuesta_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de encuesta inválido"
        )
    
    if not encuesta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Encuesta no encontrada"
        )
    
    pregunta_dict = {
        **pregunta.model_dump(),
        "encuesta_id": encuesta_id,
        "fecha_creacion": datetime.utcnow()
    }
    
    resultado = await preguntas_collection.insert_one(pregunta_dict)
    nueva_pregunta = await preguntas_collection.find_one({"_id": resultado.inserted_id})
    
    return PreguntaResponse(
        id=str(nueva_pregunta["_id"]),
        encuesta_id=nueva_pregunta["encuesta_id"],
        texto=nueva_pregunta["texto"],
        tipo_respuesta=nueva_pregunta["tipo_respuesta"],
        opciones=nueva_pregunta.get("opciones", []),
        orden=nueva_pregunta["orden"],
        obligatoria=nueva_pregunta["obligatoria"]
    )

@router.get("/{encuesta_id}/preguntas", response_model=List[PreguntaResponse])
async def listar_preguntas(
    encuesta_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar todas las preguntas de una encuesta.
    """
    preguntas_collection = await get_collection("preguntas")
    
    cursor = preguntas_collection.find({"encuesta_id": encuesta_id}).sort("orden", 1)
    preguntas = await cursor.to_list(length=100)
    
    return [
        PreguntaResponse(
            id=str(pregunta["_id"]),
            encuesta_id=pregunta["encuesta_id"],
            texto=pregunta["texto"],
            tipo_respuesta=pregunta["tipo_respuesta"],
            opciones=pregunta.get("opciones", []),
            orden=pregunta["orden"],
            obligatoria=pregunta["obligatoria"]
        )
        for pregunta in preguntas
    ]

# ============= RESPUESTAS =============

@router.post("/{encuesta_id}/responder", response_model=MensajeResponse, status_code=status.HTTP_201_CREATED)
async def responder_encuesta(
    encuesta_id: str,
    respuestas: List[RespuestaEncuestaCreate],
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Responder a una encuesta completa.
    
    - **respuestas**: Lista de respuestas a las preguntas de la encuesta
    """
    encuestas_collection = await get_collection("encuestas")
    preguntas_collection = await get_collection("preguntas")
    respuestas_collection = await get_collection("respuestas_encuestas")
    
    # Verificar que la encuesta existe y está activa
    try:
        encuesta = await encuestas_collection.find_one({"_id": ObjectId(encuesta_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de encuesta inválido"
        )
    
    if not encuesta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Encuesta no encontrada"
        )
    
    if not encuesta.get("activa", False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Esta encuesta no está activa"
        )
    
    # Verificar que el usuario no haya respondido esta encuesta antes
    respuesta_existente = await respuestas_collection.find_one({
        "encuesta_id": encuesta_id,
        "usuario_id": usuario_actual["_id"]
    })
    
    if respuesta_existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya has respondido esta encuesta"
        )
    
    # Guardar las respuestas
    respuestas_guardadas = []
    for respuesta in respuestas:
        respuesta_dict = {
            "encuesta_id": encuesta_id,
            "pregunta_id": respuesta.pregunta_id,
            "usuario_id": usuario_actual["_id"],
            "respuesta": respuesta.respuesta,
            "fecha_respuesta": datetime.utcnow()
        }
        resultado = await respuestas_collection.insert_one(respuesta_dict)
        respuestas_guardadas.append(str(resultado.inserted_id))
    
    return MensajeResponse(
        mensaje=f"Encuesta respondida exitosamente. {len(respuestas_guardadas)} respuestas guardadas.",
        codigo=status.HTTP_201_CREATED
    )

@router.get("/{encuesta_id}/mis-respuestas", response_model=List[RespuestaEncuestaResponse])
async def obtener_mis_respuestas(
    encuesta_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener las respuestas del usuario actual a una encuesta específica.
    """
    respuestas_collection = await get_collection("respuestas_encuestas")
    
    cursor = respuestas_collection.find({
        "encuesta_id": encuesta_id,
        "usuario_id": usuario_actual["_id"]
    })
    respuestas = await cursor.to_list(length=100)
    
    return [
        RespuestaEncuestaResponse(
            id=str(respuesta["_id"]),
            encuesta_id=respuesta["encuesta_id"],
            pregunta_id=respuesta["pregunta_id"],
            usuario_id=respuesta["usuario_id"],
            respuesta=respuesta["respuesta"],
            fecha_respuesta=respuesta["fecha_respuesta"]
        )
        for respuesta in respuestas
    ]

@router.get("/{encuesta_id}/resultados", response_model=dict)
async def obtener_resultados_encuesta(
    encuesta_id: str,
    usuario_actual: dict = Depends(obtener_usuario_docente_o_admin)
):
    """
    Obtener resultados agregados de una encuesta (administradores y docentes).
    """
    respuestas_collection = await get_collection("respuestas_encuestas")
    preguntas_collection = await get_collection("preguntas")
    
    # Obtener todas las preguntas de la encuesta
    cursor_preguntas = preguntas_collection.find({"encuesta_id": encuesta_id}).sort("orden", 1)
    preguntas = await cursor_preguntas.to_list(length=100)
    
    resultados = {
        "encuesta_id": encuesta_id,
        "total_respuestas": await respuestas_collection.count_documents({"encuesta_id": encuesta_id}),
        "preguntas": []
    }
    
    for pregunta in preguntas:
        pregunta_id = str(pregunta["_id"])
        
        # Obtener todas las respuestas a esta pregunta
        cursor_respuestas = respuestas_collection.find({
            "encuesta_id": encuesta_id,
            "pregunta_id": pregunta_id
        })
        respuestas = await cursor_respuestas.to_list(length=1000)
        
        resultados["preguntas"].append({
            "pregunta_id": pregunta_id,
            "texto": pregunta["texto"],
            "tipo": pregunta["tipo_respuesta"],
            "total_respuestas": len(respuestas),
            "respuestas": [r["respuesta"] for r in respuestas]
        })
    
    return resultados
