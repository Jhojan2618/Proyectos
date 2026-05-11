from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional
from datetime import datetime, timedelta
from bson import ObjectId

from database import get_collection
from schemas import ReporteRequest, ReporteResponse, MensajeResponse
from auth import obtener_usuario_actual

router = APIRouter(
    prefix="/reportes",
    tags=["Reportes"]
)

@router.post("/generar", response_model=ReporteResponse, status_code=status.HTTP_201_CREATED)
async def generar_reporte(
    solicitud: ReporteRequest,
    usuario_id: Optional[str] = None,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Generar un reporte de actividad.
    
    - **periodo**: semanal, mensual o anual
    - **fecha_inicio**: Fecha de inicio del período (opcional)
    - **fecha_fin**: Fecha de fin del período (opcional)
    - **usuario_id**: ID del usuario para el reporte (opcional, solo para admin/padre)
    """
    # Determinar el usuario del reporte
    if usuario_id:
        # Verificar permisos
        if usuario_actual["rol"] not in ["admin", "padre", "docente"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos para generar reportes de otros usuarios"
            )
        
        if usuario_actual["rol"] == "padre":
            if usuario_id not in usuario_actual.get("hijos_ids", []):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Solo puedes generar reportes de tus hijos"
                )
        elif usuario_actual["rol"] == "docente":
            # Los docentes pueden generar reportes de cualquier estudiante
            # Verificar que el usuario objetivo es un estudiante
            usuarios_collection = await get_collection("usuarios")
            try:
                usuario_objetivo = await usuarios_collection.find_one({"_id": ObjectId(usuario_id)})
                if not usuario_objetivo or usuario_objetivo.get("rol") != "estudiante":
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Los docentes solo pueden generar reportes de estudiantes"
                    )
            except:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="ID de usuario inválido"
                )
        
        target_usuario_id = usuario_id
    else:
        target_usuario_id = usuario_actual["_id"]
    
    # Calcular fechas del período
    if solicitud.fecha_inicio and solicitud.fecha_fin:
        fecha_inicio = solicitud.fecha_inicio
        fecha_fin = solicitud.fecha_fin
    else:
        fecha_fin = datetime.utcnow()
        if solicitud.periodo == "semanal":
            fecha_inicio = fecha_fin - timedelta(days=7)
        elif solicitud.periodo == "mensual":
            fecha_inicio = fecha_fin - timedelta(days=30)
        else:  # anual
            fecha_inicio = fecha_fin - timedelta(days=365)
    
    # Obtener datos del reporte
    datos_reporte = await calcular_datos_reporte(target_usuario_id, fecha_inicio, fecha_fin)
    
    # Guardar el reporte
    reportes_collection = await get_collection("reportes")
    
    reporte_dict = {
        "usuario_id": target_usuario_id,
        "periodo": solicitud.periodo,
        "fecha_inicio": fecha_inicio,
        "fecha_fin": fecha_fin,
        "datos": datos_reporte,
        "fecha_generacion": datetime.utcnow()
    }
    
    resultado = await reportes_collection.insert_one(reporte_dict)
    nuevo_reporte = await reportes_collection.find_one({"_id": resultado.inserted_id})
    
    return ReporteResponse(
        id=str(nuevo_reporte["_id"]),
        usuario_id=nuevo_reporte["usuario_id"],
        periodo=nuevo_reporte["periodo"],
        fecha_inicio=nuevo_reporte["fecha_inicio"],
        fecha_fin=nuevo_reporte["fecha_fin"],
        datos=nuevo_reporte["datos"],
        fecha_generacion=nuevo_reporte["fecha_generacion"]
    )

@router.get("/mis-reportes", response_model=List[ReporteResponse])
async def listar_mis_reportes(
    periodo: Optional[str] = Query(None, pattern="^(semanal|mensual|anual)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Listar todos los reportes generados del usuario actual.
    
    - **periodo**: Filtrar por tipo de período (opcional)
    """
    reportes_collection = await get_collection("reportes")
    
    filtro = {"usuario_id": usuario_actual["_id"]}
    if periodo:
        filtro["periodo"] = periodo
    
    cursor = reportes_collection.find(filtro).sort("fecha_generacion", -1).skip(skip).limit(limit)
    reportes = await cursor.to_list(length=limit)
    
    return [
        ReporteResponse(
            id=str(reporte["_id"]),
            usuario_id=reporte["usuario_id"],
            periodo=reporte["periodo"],
            fecha_inicio=reporte["fecha_inicio"],
            fecha_fin=reporte["fecha_fin"],
            datos=reporte["datos"],
            fecha_generacion=reporte["fecha_generacion"]
        )
        for reporte in reportes
    ]

@router.get("/{reporte_id}", response_model=ReporteResponse)
async def obtener_reporte(
    reporte_id: str,
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener un reporte específico.
    """
    reportes_collection = await get_collection("reportes")
    
    try:
        reporte = await reportes_collection.find_one({"_id": ObjectId(reporte_id)})
    except:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ID de reporte inválido"
        )
    
    if not reporte:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reporte no encontrado"
        )
    
    # Verificar permisos
    if usuario_actual["rol"] != "admin" and reporte["usuario_id"] != usuario_actual["_id"]:
        if usuario_actual["rol"] == "padre":
            if reporte["usuario_id"] not in usuario_actual.get("hijos_ids", []):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="No tienes permisos para ver este reporte"
                )
        elif usuario_actual["rol"] == "docente":
            # Los docentes pueden ver reportes de cualquier estudiante
            # Verificar que el reporte es de un estudiante
            usuarios_collection = await get_collection("usuarios")
            try:
                usuario_objetivo = await usuarios_collection.find_one({"_id": ObjectId(reporte["usuario_id"])})
                if not usuario_objetivo or usuario_objetivo.get("rol") != "estudiante":
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Los docentes solo pueden ver reportes de estudiantes"
                    )
            except:
                pass  # Si hay error, permitir que continúe (el usuario podría no existir)
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos para ver este reporte"
            )
    
    return ReporteResponse(
        id=str(reporte["_id"]),
        usuario_id=reporte["usuario_id"],
        periodo=reporte["periodo"],
        fecha_inicio=reporte["fecha_inicio"],
        fecha_fin=reporte["fecha_fin"],
        datos=reporte["datos"],
        fecha_generacion=reporte["fecha_generacion"]
    )

@router.get("/estadisticas/resumen", response_model=dict)
async def obtener_estadisticas_usuario(
    usuario_id: Optional[str] = None,
    dias: int = Query(30, ge=1, le=365),
    usuario_actual: dict = Depends(obtener_usuario_actual)
):
    """
    Obtener estadísticas resumidas de un usuario.
    
    - **usuario_id**: ID del usuario (opcional, por defecto el usuario actual)
    - **dias**: Número de días hacia atrás para calcular estadísticas
    """
    # Obtener el ID del usuario actual (puede ser _id o id dependiendo de cómo venga)
    usuario_actual_id = usuario_actual.get("_id") or usuario_actual.get("id")
    
    print(f"📊 Obteniendo estadísticas - usuario_id param: {usuario_id}, usuario_actual_id: {usuario_actual_id}, días: {dias}")
    
    # Determinar el usuario
    if usuario_id:
        if usuario_actual["rol"] not in ["admin", "padre", "docente"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permisos para ver estadísticas de otros usuarios"
            )
        target_usuario_id = usuario_id
    else:
        target_usuario_id = usuario_actual_id
    
    print(f"🎯 Usuario objetivo para estadísticas: {target_usuario_id}")
    
    fecha_fin = datetime.utcnow()
    fecha_inicio = fecha_fin - timedelta(days=dias)
    
    print(f"📅 Período: {fecha_inicio.isoformat()} a {fecha_fin.isoformat()}")
    
    datos = await calcular_datos_reporte(target_usuario_id, fecha_inicio, fecha_fin)
    
    print(f"✅ Estadísticas calculadas - Total registros: {datos.get('total_registros', 0)}")
    
    return datos

async def calcular_datos_reporte(usuario_id: str, fecha_inicio: datetime, fecha_fin: datetime) -> dict:
    """
    Calcular todos los datos para un reporte de actividad.
    """
    registros_collection = await get_collection("registros_actividad")
    
    print(f"🔍 Buscando registros para usuario: {usuario_id}")
    print(f"📅 Rango de fechas: {fecha_inicio.isoformat()} a {fecha_fin.isoformat()}")
    
    # Obtener todos los registros del período
    cursor = registros_collection.find({
        "usuario_id": usuario_id,
        "fecha": {
            "$gte": fecha_inicio,
            "$lte": fecha_fin
        }
    }).sort("fecha", 1)
    
    registros = await cursor.to_list(length=1000)
    
    print(f"📊 Registros encontrados: {len(registros)}")
    
    if not registros:
        print("⚠️ No se encontraron registros para este período")
        return {
            "total_registros": 0,
            "mensaje": "No hay datos disponibles para este período"
        }
    
    # Calcular totales
    total_horas_juego = sum(r["horas_juego"] for r in registros)
    total_horas_estudio = sum(r["horas_estudio"] for r in registros)
    
    # Calcular promedios
    promedio_juego_diario = total_horas_juego / len(registros)
    promedio_estudio_diario = total_horas_estudio / len(registros)
    
    # Encontrar máximos y mínimos
    max_juego = max(registros, key=lambda x: x["horas_juego"])
    min_juego = min(registros, key=lambda x: x["horas_juego"])
    max_estudio = max(registros, key=lambda x: x["horas_estudio"])
    min_estudio = min(registros, key=lambda x: x["horas_estudio"])
    
    # Calcular balance (ideal: más estudio que juego)
    dias_con_buen_balance = sum(1 for r in registros if r["horas_estudio"] >= r["horas_juego"])
    porcentaje_balance = (dias_con_buen_balance / len(registros)) * 100
    
    # Tendencias por semana
    tendencias_semanales = []
    registros_por_semana = {}
    
    for registro in registros:
        # Obtener el número de semana
        semana = registro["fecha"].isocalendar()[1]
        if semana not in registros_por_semana:
            registros_por_semana[semana] = {
                "juego": [],
                "estudio": []
            }
        registros_por_semana[semana]["juego"].append(registro["horas_juego"])
        registros_por_semana[semana]["estudio"].append(registro["horas_estudio"])
    
    for semana, datos in sorted(registros_por_semana.items()):
        tendencias_semanales.append({
            "semana": semana,
            "promedio_juego": sum(datos["juego"]) / len(datos["juego"]),
            "promedio_estudio": sum(datos["estudio"]) / len(datos["estudio"]),
            "total_dias": len(datos["juego"])
        })
    
    # Estados emocionales
    estados_emocionales = {}
    for registro in registros:
        estado = registro.get("estado_emocional")
        # Si no hay estado emocional o es None, contar como "ninguno"
        if not estado or estado == "":
            estado = "ninguno"
        # Contar el estado (incluyendo "ninguno")
        estados_emocionales[estado] = estados_emocionales.get(estado, 0) + 1
    
    # Datos del reporte
    datos = {
        "total_registros": len(registros),
        "periodo_analizado": {
            "inicio": fecha_inicio.isoformat(),
            "fin": fecha_fin.isoformat(),
            "dias": (fecha_fin - fecha_inicio).days
        },
        "horas_totales": {
            "juego": round(total_horas_juego, 2),
            "estudio": round(total_horas_estudio, 2),
            "total": round(total_horas_juego + total_horas_estudio, 2)
        },
        "promedios_diarios": {
            "juego": round(promedio_juego_diario, 2),
            "estudio": round(promedio_estudio_diario, 2)
        },
        "maximos": {
            "juego": {
                "horas": max_juego["horas_juego"],
                "fecha": max_juego["fecha"].isoformat()
            },
            "estudio": {
                "horas": max_estudio["horas_estudio"],
                "fecha": max_estudio["fecha"].isoformat()
            }
        },
        "minimos": {
            "juego": {
                "horas": min_juego["horas_juego"],
                "fecha": min_juego["fecha"].isoformat()
            },
            "estudio": {
                "horas": min_estudio["horas_estudio"],
                "fecha": min_estudio["fecha"].isoformat()
            }
        },
        "balance": {
            "dias_con_buen_balance": dias_con_buen_balance,
            "porcentaje": round(porcentaje_balance, 2),
            "evaluacion": "Excelente" if porcentaje_balance >= 70 else "Bueno" if porcentaje_balance >= 50 else "Mejorable"
        },
        "tendencias_semanales": tendencias_semanales,
        "estados_emocionales": estados_emocionales,
        "recomendaciones": generar_recomendaciones(
            promedio_juego_diario,
            promedio_estudio_diario,
            porcentaje_balance
        )
    }
    
    return datos

def generar_recomendaciones(promedio_juego: float, promedio_estudio: float, balance: float) -> List[str]:
    """
    Generar recomendaciones basadas en los datos del reporte.
    """
    recomendaciones = []
    
    if promedio_juego > 3:
        recomendaciones.append("⚠️ El tiempo promedio de juego supera las 3 horas diarias. Considera reducir el tiempo de videojuegos.")
    
    if promedio_estudio < 2:
        recomendaciones.append("📚 Se recomienda aumentar el tiempo dedicado al estudio a al menos 2 horas diarias.")
    
    if promedio_juego > promedio_estudio:
        recomendaciones.append("⚖️ El tiempo de juego supera al tiempo de estudio. Intenta invertir esta proporción.")
    
    if balance < 50:
        recomendaciones.append("🎯 Menos del 50% de los días tienen un balance saludable. Establece horarios fijos para estudio y juego.")
    
    if promedio_estudio >= 2 and promedio_juego <= 3:
        recomendaciones.append("✅ ¡Excelente balance! Mantén estos hábitos saludables.")
    
    if not recomendaciones:
        recomendaciones.append("👍 Tus hábitos están bien encaminados. Continúa así.")
    
    return recomendaciones
