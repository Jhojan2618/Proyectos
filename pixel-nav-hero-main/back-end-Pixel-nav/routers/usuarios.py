from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional
from datetime import datetime
from bson import ObjectId

from database import get_collection
from schemas import (
    UsuarioResponse, MensajeResponse, ConfiguracionCreate, 
    ConfiguracionResponse, RegistroActividadCreate, RegistroActividadResponse,
    RetoCreate, RetoResponse
)
from auth import (
    obtener_usuario_actual, obtener_usuario_admin,
    obtener_usuario_padre_o_admin
)

router = APIRouter(
    prefix="/usuarios",
    tags=["Usuarios"]
)

@router.get("", response_model=List[UsuarioResponse])
async def listar_usuarios(
    rol: Optional[str] = Query(None, pattern="^(admin|padre|estudiante|docente)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    admin: dict = Depends(obtener_usuario_admin)
):
    """
    Listar todos los usuarios del sistema (solo administradores).
    
    - **rol**: Filtrar por rol específico (opcional)
    - **skip**: Número de registros a saltar
    - **limit**: Número máximo de registros a devolver
    """
    usuarios_collection = await get_collection("usuarios")
    
    filtro = {}
    if rol:
        filtro["rol"] = rol
    
    cursor = usuarios_collection.find(filtro).skip(skip).limit(limit)
    usuarios = await cursor.to_list(length=limit)
    
    return [
        UsuarioResponse(
            id=str(usuario["_id"]),
            nombre=usuario["nombre"],
            email=usuario["email"],
            rol=usuario["rol"],
            activo=usuario["activo"],
            verificado=usuario.get("verificado", False),
            fecha_registro=usuario["fecha_registro"],
            edad=usuario.get("edad"),
            grado=usuario.get("grado")
        )
        for usuario in usuarios
    ]

@router.get("/mis-hijos", response_model=List[UsuarioResponse])
async def obtener_mis_hijos(
    busqueda: Optional[str] = Query(None, min_length=1, max_length=50),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener la lista completa de información de los hijos de un padre.
    
    - Solo los usuarios con rol "padre" pueden acceder a este endpoint
    - Retorna una lista vacía si el padre no tiene hijos asignados
    - **busqueda**: Texto opcional para filtrar hijos por nombre o email (case-insensitive)
    """
    # Verificar que el usuario actual tenga rol "padre"
    if usuario_actual.get("rol") != "padre":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los padres pueden acceder a esta información"
        )
    
    # Obtener los IDs de los hijos
    hijos_ids = usuario_actual.get("hijos_ids", [])
    
    # Si no tiene hijos, retornar lista vacía
    if not hijos_ids or len(hijos_ids) == 0:
        return []
    
    usuarios_collection = await get_collection("usuarios")
    
    # Convertir los IDs de string a ObjectId para la búsqueda
    try:
        hijos_object_ids = [ObjectId(hijo_id) for hijo_id in hijos_ids]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error al procesar los IDs de los hijos: {str(e)}"
        )
    
    # Construir filtro
    filtro = {"_id": {"$in": hijos_object_ids}}
    
    # Si hay búsqueda, agregar filtro por nombre o email
    if busqueda:
        filtro["$or"] = [
            {"nombre": {"$regex": busqueda, "$options": "i"}},
            {"email": {"$regex": busqueda, "$options": "i"}}
        ]
    
    # Buscar todos los usuarios cuyos _id estén en la lista de hijos
    cursor = usuarios_collection.find(filtro)
    hijos = await cursor.to_list(length=100)  # Límite razonable de hijos
    
    # Retornar la lista de UsuarioResponse
    return [
        UsuarioResponse(
            id=str(hijo["_id"]),
            nombre=hijo["nombre"],
            email=hijo["email"],
            rol=hijo["rol"],
            activo=hijo["activo"],
            verificado=hijo.get("verificado", False),
            fecha_registro=hijo["fecha_registro"],
            edad=hijo.get("edad"),
            grado=hijo.get("grado")
        )
        for hijo in hijos
    ]

@router.get("/estudiantes-disponibles", response_model=List[UsuarioResponse])
async def listar_estudiantes_disponibles(
    busqueda: Optional[str] = Query(None, min_length=1, max_length=50),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar estudiantes disponibles para que un padre los agregue como hijos.
    
    - Solo los padres pueden acceder a este endpoint
    - Retorna estudiantes que aún no tienen un padre asignado o que no están en la lista del padre actual
    - **busqueda**: Texto opcional para filtrar estudiantes por nombre o email
    """
    # Verificar que el usuario actual tenga rol "padre"
    if usuario_actual.get("rol") != "padre":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los padres pueden acceder a esta información"
        )
    
    usuarios_collection = await get_collection("usuarios")
    
    # Obtener IDs de hijos actuales del padre
    hijos_ids_actuales = usuario_actual.get("hijos_ids", [])
    hijos_object_ids_actuales = []
    if hijos_ids_actuales:
        try:
            hijos_object_ids_actuales = [ObjectId(hid) for hid in hijos_ids_actuales]
        except:
            pass
    
    # Construir filtro: estudiantes que no estén en la lista actual del padre
    filtro = {"rol": "estudiante"}
    
    if hijos_object_ids_actuales:
        filtro["_id"] = {"$nin": hijos_object_ids_actuales}
    
    # Si hay búsqueda, agregar filtro por nombre o email
    if busqueda:
        filtro["$or"] = [
            {"nombre": {"$regex": busqueda, "$options": "i"}},
            {"email": {"$regex": busqueda, "$options": "i"}}
        ]
    
    cursor = usuarios_collection.find(filtro).limit(50)
    estudiantes = await cursor.to_list(length=50)
    
    return [
        UsuarioResponse(
            id=str(estudiante["_id"]),
            nombre=estudiante["nombre"],
            email=estudiante["email"],
            rol=estudiante["rol"],
            activo=estudiante["activo"],
            verificado=estudiante.get("verificado", False),
            fecha_registro=estudiante["fecha_registro"],
            edad=estudiante.get("edad"),
            grado=estudiante.get("grado")
        )
        for estudiante in estudiantes
    ]

@router.post("/mis-hijos/{hijo_id}", response_model=MensajeResponse)
async def agregar_hijo(
    hijo_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Agregar un estudiante como hijo de un padre.
    
    - Solo los padres pueden agregar hijos
    - El estudiante debe existir y tener rol "estudiante"
    """
    # Verificar que el usuario actual tenga rol "padre"
    if usuario_actual.get("rol") != "padre":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los padres pueden agregar hijos"
        )
    
    usuarios_collection = await get_collection("usuarios")
    usuario_actual_id = usuario_actual.get("_id") or usuario_actual.get("id")
    
    # Verificar que el hijo existe y es estudiante
    try:
        hijo = await usuarios_collection.find_one({"_id": ObjectId(hijo_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de estudiante inválido"
        )
    
    if not hijo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Estudiante no encontrado"
        )
    
    if hijo["rol"] != "estudiante":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo se pueden agregar estudiantes como hijos"
        )
    
    # Obtener hijos actuales
    hijos_ids = usuario_actual.get("hijos_ids", [])
    
    # Verificar que no esté ya agregado
    if hijo_id in hijos_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este estudiante ya está agregado como hijo"
        )
    
    # Agregar el hijo a la lista
    hijos_ids.append(hijo_id)
    
    # Actualizar el padre en la base de datos
    await usuarios_collection.update_one(
        {"_id": ObjectId(usuario_actual_id)},
        {
            "$set": {
                "hijos_ids": hijos_ids,
                "fecha_actualizacion": datetime.utcnow()
            }
        }
    )
    
    return MensajeResponse(
        mensaje=f"Estudiante {hijo['nombre']} agregado como hijo exitosamente",
        codigo=status.HTTP_200_OK
    )

@router.delete("/mis-hijos/{hijo_id}", response_model=MensajeResponse)
async def quitar_hijo(
    hijo_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Quitar un estudiante de la lista de hijos de un padre.
    
    - Solo los padres pueden quitar hijos
    """
    # Verificar que el usuario actual tenga rol "padre"
    if usuario_actual.get("rol") != "padre":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los padres pueden quitar hijos"
        )
    
    usuarios_collection = await get_collection("usuarios")
    usuario_actual_id = usuario_actual.get("_id") or usuario_actual.get("id")
    
    # Obtener hijos actuales
    hijos_ids = usuario_actual.get("hijos_ids", [])
    
    # Verificar que el hijo esté en la lista
    if hijo_id not in hijos_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Este estudiante no está en tu lista de hijos"
        )
    
    # Obtener nombre del hijo antes de quitarlo
    try:
        hijo = await usuarios_collection.find_one({"_id": ObjectId(hijo_id)})
        nombre_hijo = hijo["nombre"] if hijo else "Estudiante"
    except:
        nombre_hijo = "Estudiante"
    
    # Quitar el hijo de la lista
    hijos_ids.remove(hijo_id)
    
    # Actualizar el padre en la base de datos
    await usuarios_collection.update_one(
        {"_id": ObjectId(usuario_actual_id)},
        {
            "$set": {
                "hijos_ids": hijos_ids,
                "fecha_actualizacion": datetime.utcnow()
            }
        }
    )
    
    return MensajeResponse(
        mensaje=f"Estudiante {nombre_hijo} eliminado de tu lista de hijos",
        codigo=status.HTTP_200_OK
    )

@router.get("/estudiantes", response_model=List[UsuarioResponse])
async def listar_estudiantes(
    busqueda: Optional[str] = Query(None, min_length=1, max_length=50),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar todos los estudiantes del sistema (para docentes y administradores).
    
    - Solo los usuarios con rol "docente" o "admin" pueden acceder a este endpoint
    - Retorna todos los estudiantes del sistema
    - **busqueda**: Texto opcional para filtrar estudiantes por nombre o email (case-insensitive)
    """
    # Verificar que el usuario actual tenga rol "docente" o "admin"
    if usuario_actual.get("rol") not in ["docente", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los docentes y administradores pueden acceder a esta información"
        )
    
    usuarios_collection = await get_collection("usuarios")
    
    # Construir filtro: solo estudiantes
    filtro = {"rol": "estudiante"}
    
    # Si hay búsqueda, agregar filtro por nombre o email
    if busqueda:
        filtro["$or"] = [
            {"nombre": {"$regex": busqueda, "$options": "i"}},
            {"email": {"$regex": busqueda, "$options": "i"}}
        ]
    
    cursor = usuarios_collection.find(filtro).limit(100)  # Límite razonable
    estudiantes = await cursor.to_list(length=100)
    
    return [
        UsuarioResponse(
            id=str(estudiante["_id"]),
            nombre=estudiante["nombre"],
            email=estudiante["email"],
            rol=estudiante["rol"],
            activo=estudiante["activo"],
            verificado=estudiante.get("verificado", False),
            fecha_registro=estudiante["fecha_registro"],
            edad=estudiante.get("edad"),
            grado=estudiante.get("grado")
        )
        for estudiante in estudiantes
    ]

@router.get("/{usuario_id}", response_model=UsuarioResponse)
async def obtener_usuario(
    usuario_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener información de un usuario específico.
    
    - Los usuarios solo pueden ver su propia información
    - Los padres pueden ver información de sus hijos
    - Los docentes pueden ver información de sus estudiantes
    - Los administradores pueden ver cualquier usuario
    """
    usuarios_collection = await get_collection("usuarios")
    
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
    
    # Verificar permisos
    if usuario_actual["rol"] != "admin":
        # Los usuarios solo pueden ver su propia información
        if str(usuario["_id"]) != usuario_actual["_id"]:
            # Los padres pueden ver a sus hijos
            if usuario_actual["rol"] == "padre":
                if usuario_id not in usuario_actual.get("hijos_ids", []):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="No tienes permisos para ver este usuario"
                    )
            # Los docentes pueden ver a todos los estudiantes
            elif usuario_actual["rol"] == "docente":
                # Verificar que el usuario que se intenta ver es un estudiante
                if usuario.get("rol") != "estudiante":
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Los docentes solo pueden ver información de estudiantes"
                    )
            else:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="No tienes permisos para ver este usuario"
                )
    
    return UsuarioResponse(
        id=str(usuario["_id"]),
        nombre=usuario["nombre"],
        email=usuario["email"],
        rol=usuario["rol"],
        activo=usuario["activo"],
        verificado=usuario.get("verificado", False),
        fecha_registro=usuario["fecha_registro"],
        edad=usuario.get("edad"),
        grado=usuario.get("grado")
    )

# ============= CONFIGURACIÓN DEL USUARIO =============

@router.get("/{usuario_id}/configuracion", response_model=ConfiguracionResponse)
async def obtener_configuracion(
    usuario_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener la configuración de un usuario.
    Si no existe, crea una configuración por defecto.
    """
    try:
        # Obtener el ID del usuario actual (puede ser _id o id dependiendo de cómo venga)
        usuario_actual_id = usuario_actual.get("_id") or usuario_actual.get("id")
        
        print(f"🔍 Obteniendo configuración - usuario_id: {usuario_id}, usuario_actual_id: {usuario_actual_id}, rol: {usuario_actual.get('rol')}")
        
        # Verificar permisos
        es_propio_usuario = usuario_id == usuario_actual_id
        es_admin = usuario_actual.get("rol") == "admin"
        es_padre_de_hijo = usuario_actual.get("rol") == "padre" and usuario_id in usuario_actual.get("hijos_ids", [])
        
        print(f"🔐 Verificación de permisos - es_propio: {es_propio_usuario}, es_admin: {es_admin}, es_padre: {es_padre_de_hijo}")
        
        if not (es_propio_usuario or es_admin or es_padre_de_hijo):
            print(f"❌ Permiso denegado para usuario {usuario_id}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos para ver esta configuración"
            )
        
        configuraciones_collection = await get_collection("configuraciones")
        
        config = await configuraciones_collection.find_one({"usuario_id": usuario_id})
        
        # Si no existe configuración, crear una por defecto
        if not config:
            print(f"📝 No existe configuración para usuario {usuario_id}, creando una por defecto...")
            config_por_defecto = {
                "usuario_id": usuario_id,
                "limite_diario_horas_juego": 3.0,
                "limite_semanal_horas_juego": 15.0,
                "horarios_permitidos": [],
                "alertas_activas": True,
                "umbral_alerta_juego": 3.0,
                "fecha_creacion": datetime.utcnow(),
                "fecha_actualizacion": datetime.utcnow()
            }
            # Crear la configuración en la base de datos
            resultado = await configuraciones_collection.insert_one(config_por_defecto)
            config = await configuraciones_collection.find_one({"_id": resultado.inserted_id})
            print(f"✅ Configuración por defecto creada para usuario {usuario_id}")
        
        print(f"✅ Configuración encontrada para usuario {usuario_id}")
        
        return ConfiguracionResponse(
            id=str(config["_id"]),
            usuario_id=config["usuario_id"],
            limite_diario_horas_juego=config["limite_diario_horas_juego"],
            limite_semanal_horas_juego=config["limite_semanal_horas_juego"],
            horarios_permitidos=config.get("horarios_permitidos", []),
            alertas_activas=config.get("alertas_activas", True),
            umbral_alerta_juego=config.get("umbral_alerta_juego", 3.0),
            fecha_creacion=config.get("fecha_creacion", datetime.utcnow()),
            fecha_actualizacion=config.get("fecha_actualizacion", datetime.utcnow())
        )
    except HTTPException:
        # Re-lanzar HTTPException para que FastAPI la maneje correctamente con CORS
        raise
    except Exception as e:
        print(f"❌ Error inesperado al obtener configuración: {type(e).__name__}: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al obtener la configuración: {str(e)}"
        )

@router.post("/{usuario_id}/configuracion", response_model=ConfiguracionResponse, status_code=status.HTTP_201_CREATED)
async def crear_configuracion(
    usuario_id: str,
    config: ConfiguracionCreate,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Crear o actualizar la configuración de un usuario (padres, docentes y administradores).
    """
    # Obtener el ID del usuario actual (puede ser _id o id dependiendo de cómo venga)
    usuario_actual_id = usuario_actual.get("_id") or usuario_actual.get("id")
    
    # Verificar permisos: admin, padre (para sus hijos), docente (para cualquier estudiante), o el propio usuario
    es_admin = usuario_actual.get("rol") == "admin"
    es_padre_de_hijo = usuario_actual.get("rol") == "padre" and usuario_id in usuario_actual.get("hijos_ids", [])
    es_docente = usuario_actual.get("rol") == "docente"
    es_propio_usuario = usuario_id == usuario_actual_id
    
    # Si es docente, verificar que el usuario objetivo es un estudiante
    if es_docente and usuario_id != usuario_actual_id:
        try:
            usuario_objetivo = await usuarios_collection.find_one({"_id": ObjectId(usuario_id)})
            if not usuario_objetivo or usuario_objetivo.get("rol") != "estudiante":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Los docentes solo pueden modificar configuración de estudiantes"
                )
        except:
            pass  # Si hay error, se manejará más abajo
    
    if not (es_admin or es_padre_de_hijo or (es_docente and usuario_id != usuario_actual_id) or es_propio_usuario):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para modificar esta configuración"
        )
    
    usuarios_collection = await get_collection("usuarios")
    configuraciones_collection = await get_collection("configuraciones")
    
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
    
    # Verificar si ya existe una configuración
    config_existente = await configuraciones_collection.find_one({"usuario_id": usuario_id})
    
    if config_existente:
        # Actualizar configuración existente
        resultado = await configuraciones_collection.update_one(
            {"usuario_id": usuario_id},
            {
                "$set": {
                    **config.model_dump(),
                    "fecha_actualizacion": datetime.utcnow()
                }
            }
        )
        config_actualizada = await configuraciones_collection.find_one({"usuario_id": usuario_id})
        config_dict = config_actualizada
    else:
        # Crear nueva configuración
        config_dict = {
            **config.model_dump(),
            "usuario_id": usuario_id,
            "fecha_creacion": datetime.utcnow(),
            "fecha_actualizacion": datetime.utcnow()
        }
        resultado = await configuraciones_collection.insert_one(config_dict)
        config_dict = await configuraciones_collection.find_one({"_id": resultado.inserted_id})
    
    return ConfiguracionResponse(
        id=str(config_dict["_id"]),
        usuario_id=config_dict["usuario_id"],
        limite_diario_horas_juego=config_dict["limite_diario_horas_juego"],
        limite_semanal_horas_juego=config_dict["limite_semanal_horas_juego"],
        horarios_permitidos=config_dict["horarios_permitidos"],
        alertas_activas=config_dict["alertas_activas"],
        umbral_alerta_juego=config_dict["umbral_alerta_juego"],
        fecha_creacion=config_dict["fecha_creacion"],
        fecha_actualizacion=config_dict["fecha_actualizacion"]
    )

# ============= REGISTROS DE ACTIVIDAD =============

@router.get("/{usuario_id}/registros", response_model=List[RegistroActividadResponse])
async def listar_registros(
    usuario_id: str,
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    fecha_inicio: Optional[datetime] = None,
    fecha_fin: Optional[datetime] = None,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar los registros de actividad de un usuario.
    
    - **fecha_inicio**: Filtrar desde esta fecha (opcional)
    - **fecha_fin**: Filtrar hasta esta fecha (opcional)
    """
    # Verificar permisos
    if usuario_actual["rol"] not in ["admin", "padre", "docente"] and usuario_id != usuario_actual["_id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para ver estos registros"
        )
    
    registros_collection = await get_collection("registros_actividad")
    
    filtro = {"usuario_id": usuario_id}
    
    if fecha_inicio or fecha_fin:
        filtro["fecha"] = {}
        if fecha_inicio:
            filtro["fecha"]["$gte"] = fecha_inicio
        if fecha_fin:
            filtro["fecha"]["$lte"] = fecha_fin
    
    cursor = registros_collection.find(filtro).sort("fecha", -1).skip(skip).limit(limit)
    registros = await cursor.to_list(length=limit)
    
    return [
        RegistroActividadResponse(
            id=str(registro["_id"]),
            usuario_id=registro["usuario_id"],
            fecha=registro["fecha"],
            horas_juego=registro["horas_juego"],
            horas_estudio=registro["horas_estudio"],
            estado_emocional=registro.get("estado_emocional"),
            notas=registro.get("notas"),
            fecha_creacion=registro["fecha_creacion"]
        )
        for registro in registros
    ]

@router.post("/{usuario_id}/registros", response_model=RegistroActividadResponse, status_code=status.HTTP_201_CREATED)
async def crear_registro(
    usuario_id: str,
    registro: RegistroActividadCreate,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Crear un nuevo registro de actividad para un usuario.
    """
    try:
        print(f"🔍 Intentando crear registro para usuario: {usuario_id}")
        print(f"📊 Usuario actual ID: {usuario_actual.get('_id')}")
        print(f"📊 Usuario actual rol: {usuario_actual.get('rol')}")
        print(f"📊 Datos recibidos: fecha={registro.fecha}, juego={registro.horas_juego}, estudio={registro.horas_estudio}")
        
        # Obtener el ID del usuario actual (puede ser _id o id dependiendo de cómo venga)
        usuario_actual_id = usuario_actual.get("_id") or usuario_actual.get("id")
        
        # Solo el propio usuario puede crear sus registros
        if usuario_id != usuario_actual_id and usuario_actual["rol"] != "admin":
            print(f"❌ Permiso denegado: usuario_id={usuario_id}, usuario_actual_id={usuario_actual_id}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Solo puedes crear registros para tu propia cuenta"
            )
        
        registros_collection = await get_collection("registros_actividad")
        
        # Verificar que no exista un registro para esta fecha
        fecha_inicio_dia = registro.fecha.replace(hour=0, minute=0, second=0, microsecond=0)
        fecha_fin_dia = registro.fecha.replace(hour=23, minute=59, second=59, microsecond=999999)
        
        registro_existente = await registros_collection.find_one({
            "usuario_id": usuario_id,
            "fecha": {
                "$gte": fecha_inicio_dia,
                "$lte": fecha_fin_dia
            }
        })
        
        if registro_existente:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe un registro para esta fecha"
            )
        
        # Crear el registro
        registro_dict = {
            "fecha": registro.fecha,
            "horas_juego": float(registro.horas_juego),
            "horas_estudio": float(registro.horas_estudio),
            "usuario_id": usuario_id,
            "fecha_creacion": datetime.utcnow()
        }
        
        # Agregar campos opcionales si existen
        if registro.estado_emocional:
            registro_dict["estado_emocional"] = registro.estado_emocional
        if registro.notas:
            registro_dict["notas"] = registro.notas
        
        print(f"💾 Insertando registro: {registro_dict}")
        resultado = await registros_collection.insert_one(registro_dict)
        nuevo_registro = await registros_collection.find_one({"_id": resultado.inserted_id})
        
        if not nuevo_registro:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Error al crear el registro"
            )
        
        print(f"✅ Registro creado exitosamente: {nuevo_registro['_id']}")
        
        # Verificar si se debe generar una alerta (en segundo plano, no bloquear)
        try:
            await verificar_y_crear_alerta(usuario_id, nuevo_registro["horas_juego"])
        except Exception as e:
            # No fallar si hay error al crear la alerta
            print(f"⚠️ Error al crear alerta: {e}")
        
        return RegistroActividadResponse(
            id=str(nuevo_registro["_id"]),
            usuario_id=nuevo_registro["usuario_id"],
            fecha=nuevo_registro["fecha"],
            horas_juego=nuevo_registro["horas_juego"],
            horas_estudio=nuevo_registro["horas_estudio"],
            estado_emocional=nuevo_registro.get("estado_emocional"),
            notas=nuevo_registro.get("notas"),
            fecha_creacion=nuevo_registro["fecha_creacion"]
        )
    except HTTPException as he:
        print(f"❌ HTTPException: {he.status_code} - {he.detail}")
        raise
    except Exception as e:
        print(f"❌ Error inesperado al crear registro: {type(e).__name__}: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al crear el registro: {str(e)}"
        )

# ============= RETOS =============

@router.get("/{usuario_id}/retos", response_model=List[dict])
async def listar_retos_usuario(
    usuario_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar los retos en los que participa un usuario.
    """
    if usuario_id != usuario_actual["_id"] and usuario_actual["rol"] not in ["admin", "padre", "docente"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para ver estos retos"
        )
    
    participaciones_collection = await get_collection("participaciones_retos")
    retos_collection = await get_collection("retos")
    
    cursor = participaciones_collection.find({"usuario_id": usuario_id})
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
                    "tipo": reto["tipo"]
                },
                "fecha_inicio": participacion["fecha_inicio"],
                "progreso": participacion["progreso"],
                "completado": participacion["completado"]
            })
    
    return resultado

async def verificar_y_crear_alerta(usuario_id: str, horas_juego: float):
    """Verificar si se debe crear una alerta por exceso de juego"""
    configuraciones_collection = await get_collection("configuraciones")
    alertas_collection = await get_collection("alertas")
    
    config = await configuraciones_collection.find_one({"usuario_id": usuario_id})
    
    if config and config.get("alertas_activas", True):
        umbral = config.get("umbral_alerta_juego", 3)
        
        if horas_juego >= umbral:
            # Crear alerta
            alerta = {
                "usuario_id": usuario_id,
                "tipo": "exceso_juego",
                "titulo": "Exceso de tiempo de juego",
                "mensaje": f"Has jugado {horas_juego} horas hoy, superando el límite de {umbral} horas.",
                "prioridad": "alta" if horas_juego >= umbral + 2 else "media",
                "leida": False,
                "fecha_creacion": datetime.utcnow()
            }
            await alertas_collection.insert_one(alerta)
