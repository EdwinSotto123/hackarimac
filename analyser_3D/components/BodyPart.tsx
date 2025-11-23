import React, { useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';

// Fix for missing JSX elements in strict environments
declare global {
  namespace JSX {
    interface IntrinsicElements {
      mesh: any;
      meshStandardMaterial: any;
    }
  }
}

// Fixed: Converted interface to type alias to allow extending an indexed access type
type BodyPartProps = JSX.IntrinsicElements['mesh'] & {
  nameStr: string;
  color?: string;
  onPartClick: (name: string) => void;
  selected: boolean;
  children?: React.ReactNode;
};

export const BodyPart: React.FC<BodyPartProps> = ({ nameStr, color = "#eac099", onPartClick, selected, ...props }) => {
  const [hovered, setHover] = useState(false);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onPartClick(nameStr);
  };

  // Determine color based on state
  const finalColor = selected ? "#60a5fa" : hovered ? "#93c5fd" : color;
  
  // For skeletal parts, we might want a bit more shine, for skin we want matte
  const isBone = nameStr === "Hueso" || color === "#e8e8e8"; 

  return (
    <mesh
      {...props}
      onClick={handleClick}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={(e) => { e.stopPropagation(); setHover(false); }}
    >
      {props.children}
      <meshStandardMaterial
        color={finalColor}
        roughness={isBone ? 0.4 : 0.7} // Skin is rougher/matte
        metalness={isBone ? 0.1 : 0.0} // Skin is not metallic
        flatShading={false} // Smooth shading for organic look
      />
    </mesh>
  );
};