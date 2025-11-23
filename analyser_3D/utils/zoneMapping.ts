import { Vector3, Box3, Object3D } from 'three';

/**
 * Información detallada de una zona clickeada
 */
export interface ZoneInfo {
    partName: string;
    side: 'izquierdo' | 'derecho' | 'central';
    region: 'superior' | 'medio' | 'inferior' | 'centro';
    position: 'medio' | 'lateral izquierdo' | 'lateral derecho' | 'superior' | 'inferior';
    fullDescription: string;
}

/**
 * Zonas que son bilaterales (tienen lado izquierdo y derecho)
 */
const BILATERAL_ZONES = [
    'Región Lateral del Cuello',
    'Región Esternocleidomastoidea',
    'Región Temporal',
    'Región Parotidomaseterina',
    'Región Geniana',
    'Región Cigomática',
    'Región Parietal',
    'Triángulo Submaxilar',
    'Región Supraclavicular Mayor',
    'Región Supraclavicular Menor',
    'Región Orbitaria',
    'Región Infraorbitaria'
];

/**
 * Determina si una parte del cuerpo es bilateral (tiene lado derecho e izquierdo)
 */
export function isBilateralZone(partName: string): boolean {
    return BILATERAL_ZONES.some(zone => partName.includes(zone));
}

/**
 * Calcula la posición relativa del click dentro del objeto 3D
 * @param clickPoint - Punto clickeado en coordenadas locales
 * @param object - Objeto 3D clickeado
 * @returns Información detallada de la zona
 */
export function calculateZonePosition(
    clickPoint: Vector3,
    object: Object3D,
    partName: string
): ZoneInfo {
    // Calcular el bounding box del objeto clickeado
    const box = new Box3().setFromObject(object);
    const size = new Vector3();
    const center = new Vector3();
    
    box.getSize(size);
    box.getCenter(center);

    // Calcular posiciones relativas (0 = borde izquierdo/inferior, 1 = borde derecho/superior)
    const relativeX = (clickPoint.x - box.min.x) / size.x;
    const relativeY = (clickPoint.y - box.min.y) / size.y;
    const relativeZ = (clickPoint.z - box.min.z) / size.z;

    // Determinar lado (izquierdo, derecho o central)
    let side: 'izquierdo' | 'derecho' | 'central';
    if (clickPoint.x < -0.05) {
        side = 'izquierdo';
    } else if (clickPoint.x > 0.05) {
        side = 'derecho';
    } else {
        side = 'central';
    }

    // Determinar región vertical (superior, medio, inferior)
    let region: 'superior' | 'medio' | 'inferior' | 'centro';
    if (relativeY > 0.66) {
        region = 'superior';
    } else if (relativeY > 0.33) {
        region = 'medio';
    } else {
        region = 'inferior';
    }

    // Determinar posición horizontal dentro de la zona
    let position: 'medio' | 'lateral izquierdo' | 'lateral derecho' | 'superior' | 'inferior';
    
    // Para zonas bilaterales, determinar si es medio o lateral
    if (isBilateralZone(partName)) {
        if (relativeX > 0.6) {
            position = side === 'derecho' ? 'lateral derecho' : 'lateral izquierdo';
        } else if (relativeX < 0.4) {
            position = side === 'derecho' ? 'lateral derecho' : 'lateral izquierdo';
        } else {
            position = 'medio';
        }
    } else {
        // Para zonas centrales, usar la distribución vertical
        if (relativeY > 0.7) {
            position = 'superior';
        } else if (relativeY < 0.3) {
            position = 'inferior';
        } else {
            position = 'medio';
        }
    }

    // Construir descripción completa
    let fullDescription = partName;
    
    if (isBilateralZone(partName)) {
        // Agregar lateralidad
        if (side !== 'central') {
            fullDescription = `${partName} ${side.charAt(0).toUpperCase() + side.slice(1)}`;
        }
        
        // Agregar posición dentro de la zona
        if (position === 'medio') {
            fullDescription += ', zona media';
        } else {
            fullDescription += `, zona ${position}`;
        }
        
        // Agregar altura
        if (region === 'superior') {
            fullDescription += ', parte superior';
        } else if (region === 'inferior') {
            fullDescription += ', parte inferior';
        }
    } else {
        // Para zonas no bilaterales, describir posición vertical
        if (position === 'superior') {
            fullDescription += ', parte superior';
        } else if (position === 'inferior') {
            fullDescription += ', parte inferior';
        } else if (position === 'medio') {
            fullDescription += ', zona media';
        }
    }

    return {
        partName,
        side,
        region,
        position,
        fullDescription
    };
}

/**
 * Obtiene una descripción legible de la zona clickeada
 */
export function getZoneDescription(zoneInfo: ZoneInfo): string {
    const { partName, side, position } = zoneInfo;
    
    let description = partName;
    
    // Si es bilateral, especificar el lado
    if (isBilateralZone(partName) && side !== 'central') {
        description = `${partName} ${side === 'derecho' ? 'Derecha' : 'Izquierda'}`;
    }
    
    // Agregar posición específica
    if (position !== 'medio') {
        const positionText = position.charAt(0).toUpperCase() + position.slice(1);
        description += ` - ${positionText}`;
    }
    
    return description;
}

/**
 * Formatea la información de coordenadas para debug
 */
export function formatCoordinates(point: Vector3): string {
    return `X: ${point.x.toFixed(3)}, Y: ${point.y.toFixed(3)}, Z: ${point.z.toFixed(3)}`;
}
