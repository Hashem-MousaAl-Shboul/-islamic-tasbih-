import { memo } from 'react';
import Svg, { Rect, Circle, G } from 'react-native-svg';
import { Colors } from '@/constants/colors';

export interface IslamicStarEmblemProps {
  size?: number;
  color?: string;
  secondaryColor?: string;
  strokeWidth?: number;
}

export const IslamicStarEmblem = memo(function IslamicStarEmblem({
  size = 24,
  color = Colors.secondary,
  secondaryColor,
  strokeWidth = 1.6,
}: IslamicStarEmblemProps) {
  const innerColor = secondaryColor ?? color;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <G>
        <Rect
          x={4.5}
          y={4.5}
          width={15}
          height={15}
          rx={1.5}
          stroke={color}
          strokeWidth={strokeWidth}
        />
        <Rect
          x={4.5}
          y={4.5}
          width={15}
          height={15}
          rx={1.5}
          stroke={color}
          strokeWidth={strokeWidth}
          transform="rotate(45 12 12)"
        />
        <Circle
          cx={12}
          cy={12}
          r={2.8}
          stroke={innerColor}
          strokeWidth={strokeWidth}
        />
      </G>
    </Svg>
  );
});

export default IslamicStarEmblem;
