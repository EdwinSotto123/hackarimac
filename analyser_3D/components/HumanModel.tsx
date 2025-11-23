import React, { useEffect, useLayoutEffect, useState, useMemo } from 'react';
import { BodyPart } from './BodyPart';
import { useLoader, useThree } from '@react-three/fiber';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { TextureLoader, MeshStandardMaterial, Box3, Vector3, SRGBColorSpace, DoubleSide, Texture } from 'three';
import { calculateZonePosition, getZoneDescription, type ZoneInfo } from '../utils/zoneMapping';

// Fix for missing JSX elements in strict environments
declare global {
    namespace JSX {
        interface IntrinsicElements {
            group: any;
            mesh: any;
            meshStandardMaterial: any;
            sphereGeometry: any;
            cylinderGeometry: any;
            capsuleGeometry: any;
            boxGeometry: any;
            primitive: any;
            [elemName: string]: any;
        }
    }
}

interface HumanModelProps {
    onPartSelect: (name: string, zoneInfo?: ZoneInfo, clickPoint?: { x: number; y: number; z: number }) => void;
    selectedPart: string | null;
    modelType?: 'standard' | 'custom';
}

// --- COMPONENT FOR LOADING THE USER'S SPECIFIC OBJ + TEXTURE ---
interface PointsObjModelProps {
    onPartSelect: (name: string, zoneInfo?: ZoneInfo, clickPoint?: { x: number; y: number; z: number }) => void;
    selectedPart: string | null;
    showTexture: boolean;
    externalClickPoint?: { x: number; y: number; z: number } | null;
}

const PointsObjModel: React.FC<PointsObjModelProps> = ({ onPartSelect, selectedPart, showTexture, externalClickPoint }) => {
    const [texture, setTexture] = useState<Texture | null>(null);
    const [clickedPoint, setClickedPoint] = useState<Vector3 | null>(null);
    const groupRef = React.useRef<any>(null);

    // 1. Load the OBJ Geometry
    const originalObj = useLoader(OBJLoader, '/source/cuerpoentero2/cuerpoentero.obj');
    const obj = useMemo(() => originalObj.clone(), [originalObj]);

    // 2. Load Texture
    useEffect(() => {
        const loader = new TextureLoader();
        loader.load('/textures/body_puntos.jpg', (t) => {
            t.flipY = false; // Try false, as 'weird' often means inverted UVs
            t.colorSpace = SRGBColorSpace;
            setTexture(t);
        });
    }, []);

    // 3. Initial Setup
    useLayoutEffect(() => {
        if (!obj) return;

        // Reset transforms
        obj.position.set(0, 0, 0);
        obj.scale.set(1, 1, 1);
        obj.rotation.set(0, 0, 0);

        try {
            // Scale & Center
            const scale = 0.15;
            obj.scale.set(scale, scale, scale);

            const box = new Box3().setFromObject(obj);
            const center = new Vector3();
            box.getCenter(center);
            obj.position.sub(center);

            // Save original setup
            obj.traverse((child: any) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                    if (!child.name) child.name = "Zona_General";

                    // We will set material in the effect below
                }
            });

        } catch (err) {
            console.error("[OBJ Debug] Error", err);
        }
    }, [obj]); // Removed texture from dependency as we handle it in the next effect

    // 4. Handle Material Updates (Texture Toggle & Selection)
    useEffect(() => {
        if (!obj) return;

        // Highlight Material
        const highlightMaterial = new MeshStandardMaterial({
            color: 0xFFD700,
            emissive: 0x555500,
            roughness: 0.2,
            metalness: 0.5,
            side: DoubleSide
        });

        // Standard Material (Dynamic based on showTexture)
        const standardMaterial = new MeshStandardMaterial({
            map: showTexture ? texture : null,
            color: 0xE8C59C, // Skin Color
            roughness: 0.5,
            metalness: 0.0,
            side: DoubleSide
        });

        obj.traverse((child: any) => {
            if (child.isMesh) {
                let partName = child.name.replace(/_/g, ' ').replace('Mesh', '').trim();
                
                // Check if selectedPart contains this part name (to handle full descriptions)
                const isSelected = selectedPart && selectedPart.includes(partName);

                if (isSelected) {
                    child.material = highlightMaterial;
                } else {
                    child.material = standardMaterial;
                }
                child.material.needsUpdate = true;
            }
        });
    }, [obj, selectedPart, showTexture, texture]);

    return (
        <group ref={groupRef}>
            <primitive
                object={obj}
                onClick={(e: any) => {
                    e.stopPropagation();

                    // Convert World Point to Local Point for the marker
                    // This fixes the "floating meters away" issue
                    let localPoint: Vector3 | null = null;
                    if (groupRef.current) {
                        localPoint = groupRef.current.worldToLocal(e.point.clone());
                        setClickedPoint(localPoint);
                    }

                    let partName = e.object.name || "Cuerpo Humano";
                    partName = partName.replace(/_/g, ' ').replace('Mesh', '').trim();

                    // Calculate zone position information
                    const zoneInfo = calculateZonePosition(e.point, e.object, partName);
                    
                    console.log("=== INFORMACIÓN DE ZONA ===");
                    console.log("Parte:", partName);
                    console.log("Lado:", zoneInfo.side);
                    console.log("Región:", zoneInfo.region);
                    console.log("Posición:", zoneInfo.position);
                    console.log("Descripción completa:", zoneInfo.fullDescription);
                    console.log("=========================");

                    // Pass local coordinates for accurate marker positioning
                    const clickPoint = localPoint ? { x: localPoint.x, y: localPoint.y, z: localPoint.z } : undefined;
                    onPartSelect(zoneInfo.fullDescription, zoneInfo, clickPoint);
                }}
            />

            {/* Red Point Marker */}
            {(externalClickPoint || clickedPoint) && (
                <mesh position={externalClickPoint ? [externalClickPoint.x, externalClickPoint.y, externalClickPoint.z] : clickedPoint}>
                    <sphereGeometry args={[0.05, 16, 16]} />
                    <meshBasicMaterial color="red" toneMapped={false} />
                </mesh>
            )}

            {/* Debug Helpers */}
            <gridHelper args={[10, 10]} position={[0, -2.2, 0]} />
        </group>
    );
};

// --- HEAD REGION MAPPING ---
const HEAD_REGIONS: Record<string, { name: string; description: string }> = {
    "Object_55": {
        name: "Región Frontal",
        description: "Debe su nombre al hueso, se encuentra ubicada en la parte superior y anterior de la cabeza, constituye la llamada Frente."
    },
    "Object_25": {
        name: "Región Orbitaria",
        description: "Denominada así porque alojan en ellas los órganos de la visión y los ojos."
    },
    "Object_9": {
        name: "Región Nasal",
        description: "Correspondiente a la nariz, la misma que contiene las fosas nasales."
    },
    "Object_37": {
        name: "Región Infraorbitaria",
        description: "Es aquella que se encuentra por debajo de la región orbitaria."
    },
    "Object_30": {
        name: "Región Cigomática",
        description: "Ubicada lateralmente a la región infraorbitaria, su nombre se debe a la apófisis cigomática."
    },
    "Object_47": {
        name: "Región Infratemporal",
        description: "Como su nombre lo indica se encuentra por debajo de la región temporal."
    },
    "Object_45": {
        name: "Región Temporal",
        description: "Ubicadas lateralmente en el cráneo a ese nivel se encuentran los conductos auditivos."
    },
    "Object_49": {
        name: "Región Parotidomaseterina",
        description: "Está por debajo del ángulo de la mandíbula inferior, a este nivel se encuentra la glándula parótida."
    },
    "Object_51": {
        name: "Región Geniana (Mejilla)",
        description: "También llamada de la mejilla, forman las partes laterales de la cara."
    },
    "Object_53": {
        name: "Región Labial",
        description: "Es una región situada alrededor de la hendidura de la boca."
    },
    "Object_39": {
        name: "Región Mentoniana",
        description: "Se encuentra en la parte anterior del maxilar inferior y corresponde al denominado mentón."
    },
    "Object_32": {
        name: "Triángulo Submaxilar",
        description: "Región en forma de un triangulo que se encuentra por debajo del maxilar inferior."
    },
    "Object_16": {
        name: "Triángulo Carotídeo",
        description: "Se encuentra por debajo del triángulo submaxilar, su nombre se debe a que por ahí pasa la arteria carótida."
    },
    "Object_14": {
        name: "Región Cervical Anterior",
        description: "Es aquella que se encuentra en la parte anterior del cuello."
    },
    "Object_23": {
        name: "Región Esternocleidomastoidea",
        description: "Son regiones oblicuas que atraviesan el cuello desde el hueso temporal hasta la clavícula."
    },
    "Object_18": {
        name: "Región Supraclavicular Mayor",
        description: "Es una depresión (Hundimiento) ubicada sobre la clavícula, cerca al hombro."
    },
    "Object_20": {
        name: "Región Supraclavicular Menor",
        description: "Es una depresión (Hundimiento) menor ubicada sobre la clavícula, cerca al esternón."
    },
    "Object_35": {
        name: "Región Lateral del Cuello",
        description: "Ubicado detrás de la región esternocleidomastoidea, corresponde a las partes laterales del cuello."
    },
    "Object_41": {
        name: "Región Parietal",
        description: "Es una región par, su nombre es debido a los huesos, ubicados en la parte superior del cráneo."
    },
    "Object_43": {
        name: "Región Occipital",
        description: "Se encuentra por detrás o en la parte posterior de la cavidad craneal."
    },
    "Object_28": {
        name: "Región Cervical Posterior",
        description: "Ubicada en la parte posterior o detrás del cuello."
    },
    "Object_27": {
        name: "Región Cervical Posterior",
        description: "Ubicada en la parte posterior o detrás del cuello."
    },
    "Object_22": {
        name: "Región Esternocleidomastoidea",
        description: "Son regiones oblicuas que atraviesan el cuello desde el hueso temporal hasta la clavícula."
    },
    "Object_11": {
        name: "Triángulo Submaxilar",
        description: "Región en forma de un triangulo que se encuentra por debajo del maxilar inferior."
    },
    "Object_34": {
        name: "Región Lateral del Cuello",
        description: "Ubicado detrás de la región esternocleidomastoidea, corresponde a las partes laterales del cuello."
    }
};

// --- COMPONENT FOR LOADING THE HEAD GLB ---
const HeadGltfModel: React.FC<PointsObjModelProps> = ({ onPartSelect, selectedPart, showTexture, externalClickPoint }) => {
    const [clickedPoint, setClickedPoint] = useState<Vector3 | null>(null);
    const groupRef = React.useRef<any>(null);

    // Load GLB
    const gltf = useLoader(GLTFLoader, '/head/cabeza_regiones_anatomicas.glb');
    const obj = useMemo(() => gltf.scene.clone(), [gltf]);

    // Initial Setup & Debugging
    useLayoutEffect(() => {
        if (!obj) return;

        // Reset
        obj.position.set(0, 0, 0);
        obj.scale.set(1, 1, 1);
        obj.rotation.set(0, 0, 0);

        try {
            // Scale & Center
            const box = new Box3().setFromObject(obj);
            const size = new Vector3();
            box.getSize(size);
            const center = new Vector3();
            box.getCenter(center);

            const targetHeight = 2.5;
            const scaleFactor = targetHeight / size.y;

            if (isFinite(scaleFactor) && scaleFactor > 0) {
                obj.scale.set(scaleFactor, scaleFactor, scaleFactor);
            }

            // Re-center after scale
            obj.updateMatrixWorld(true);
            const newBox = new Box3().setFromObject(obj);
            const newCenter = new Vector3();
            newBox.getCenter(newCenter);
            obj.position.sub(newCenter);

            // Move up slightly
            obj.position.y += 0.5;

            // Save original setup
            obj.traverse((child: any) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;

                    // Force DoubleSide on everything to ensure clicks work from all angles
                    child.material.side = DoubleSide;

                    // Save original material
                    if (!child.userData.originalMaterial) {
                        child.userData.originalMaterial = child.material.clone();
                        child.userData.originalMaterial.side = DoubleSide; // Ensure original is also DoubleSide
                    }
                }
            });

        } catch (err) {
            console.error("[Head Debug] Error", err);
        }
    }, [obj]);

    // Handle Materials
    useEffect(() => {
        if (!obj) return;

        const highlightMaterial = new MeshStandardMaterial({
            color: 0xFFD700,
            emissive: 0x555500,
            roughness: 0.2,
            metalness: 0.5,
            side: DoubleSide
        });

        const standardMaterial = new MeshStandardMaterial({
            color: 0xE8C59C, // Skin Color
            roughness: 0.5,
            metalness: 0.0,
            side: DoubleSide
        });

        obj.traverse((child: any) => {
            if (child.isMesh) {
                // Check if this object is in our mapping
                const regionInfo = HEAD_REGIONS[child.name];

                // Determine the name that would have been set on click
                let comparisonName = child.name;
                if (regionInfo) {
                    comparisonName = regionInfo.name;
                } else {
                    // Match the format used in onClick
                    comparisonName = "Zona No Identificada (" + child.name + ")";
                }

                // Check if selectedPart contains this part name (to handle full descriptions with laterality)
                const isSelected = selectedPart && selectedPart.includes(comparisonName);

                if (isSelected) {
                    child.material = highlightMaterial;
                } else {
                    if (!showTexture) {
                        child.material = standardMaterial;
                    } else {
                        if (child.userData.originalMaterial) {
                            child.material = child.userData.originalMaterial;
                        }
                    }
                }
                child.material.needsUpdate = true;
            }
        });
    }, [obj, selectedPart, showTexture]);

    return (
        <group ref={groupRef}>
            <primitive
                object={obj}
                onClick={(e: any) => {
                    e.stopPropagation();

                    // Debug Click
                    console.log("--- CLICK DEBUG ---");
                    console.log("Clicked Object Name:", e.object.name);
                    console.log("Clicked Point (World):", e.point);
                    console.log("Distance:", e.distance);

                    if (groupRef.current) {
                        const localPoint = groupRef.current.worldToLocal(e.point.clone());
                        setClickedPoint(localPoint);
                    }

                    // Lookup Name from Map
                    // Convert to local coordinates
                    let localPoint: Vector3 | null = null;
                    if (groupRef.current) {
                        localPoint = groupRef.current.worldToLocal(e.point.clone());
                        setClickedPoint(localPoint);
                    }

                    const rawName = e.object.name;
                    const regionInfo = HEAD_REGIONS[rawName];

                    let finalName = rawName;
                    if (regionInfo) {
                        finalName = regionInfo.name;
                        console.log(`Mapped '${rawName}' -> '${finalName}'`);
                    } else {
                        console.log(`Clicked Unknown Part: '${rawName}'`);
                        finalName = "Zona No Identificada (" + rawName + ")";
                    }

                    // Calculate zone position information
                    const zoneInfo = calculateZonePosition(e.point, e.object, finalName);
                    
                    console.log("=== INFORMACIÓN DE ZONA (CABEZA) ===");
                    console.log("Parte:", finalName);
                    console.log("Lado:", zoneInfo.side);
                    console.log("Región:", zoneInfo.region);
                    console.log("Posición:", zoneInfo.position);
                    console.log("Descripción completa:", zoneInfo.fullDescription);
                    console.log("====================================");

                    // Pass local coordinates for accurate marker positioning
                    const clickPoint = localPoint ? { x: localPoint.x, y: localPoint.y, z: localPoint.z } : undefined;
                    onPartSelect(zoneInfo.fullDescription, zoneInfo, clickPoint);
                }}
            />
            {(externalClickPoint || clickedPoint) && (
                <mesh position={externalClickPoint ? [externalClickPoint.x, externalClickPoint.y, externalClickPoint.z] : clickedPoint} renderOrder={999}>
                    <sphereGeometry args={[0.06, 32, 32]} />
                    <meshBasicMaterial color="red" toneMapped={false} depthTest={false} />
                </mesh>
            )}
        </group>
    );
};

// --- MAIN COMPONENT ---
interface HumanModelProps {
    onPartSelect: (name: string, zoneInfo?: ZoneInfo, clickPoint?: { x: number; y: number; z: number }) => void;
    selectedPart: string | null;
    activeModel: 'body' | 'head';
    showTexture?: boolean;
    externalClickPoint?: { x: number; y: number; z: number } | null;
}

export const HumanModel: React.FC<HumanModelProps> = ({ onPartSelect, selectedPart, activeModel, showTexture = false, externalClickPoint }) => {
    if (activeModel === 'head') {
        return <HeadGltfModel onPartSelect={onPartSelect} selectedPart={selectedPart} showTexture={showTexture} externalClickPoint={externalClickPoint} />;
    }

    // Default to Body
    return <PointsObjModel onPartSelect={onPartSelect} selectedPart={selectedPart} showTexture={showTexture} externalClickPoint={externalClickPoint} />;
};
