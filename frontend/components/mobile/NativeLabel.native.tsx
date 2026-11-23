import { Text, type AccessibilityRole, type TextStyle } from 'react-native';

export type NativeLabelProps = {
  accessibilityRole?: AccessibilityRole;
  color: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: TextStyle['fontWeight'];
  letterSpacing?: number;
  lineHeight: number;
  numberOfLines: number;
  testID?: string;
  text: string;
  textAlign?: TextStyle['textAlign'];
};

export function NativeLabel({
  accessibilityRole,
  color,
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
  lineHeight,
  numberOfLines,
  testID,
  text,
  textAlign,
}: NativeLabelProps) {
  return (
    <Text
      accessibilityRole={accessibilityRole}
      allowFontScaling
      numberOfLines={numberOfLines}
      style={{
        color,
        fontFamily,
        fontSize,
        fontWeight,
        letterSpacing,
        lineHeight,
        textAlign,
      }}
      testID={testID}
    >
      {text}
    </Text>
  );
}
