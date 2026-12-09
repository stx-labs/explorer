import { Text, TextProps } from '@/ui/Text';

export function SearchItemTitle(props: TextProps) {
  return (
    <Text
      fontSize={'sm'}
      fontFamily="var(--font-instrument-sans)"
      color={'textPrimary'}
      textDecoration={'underline'}
      cursor={'pointer'}
      textOverflow={'ellipsis'}
      overflow={'hidden'}
      whiteSpace={'nowrap'}
      {...props}
    >
      {props.children}
    </Text>
  );
}
