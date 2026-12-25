import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { User } from 'lucide-react-native';

interface Props {
  uri: string | null;
  size: number;
  color: string;
  background: string;
}

/** صورة الحساب، وأيقونة بديلة للزائر أو عند تعذر تحميل الصورة. */
export default function UserAvatar({ uri, size, color, background }: Props) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const shape = { width: size, height: size, borderRadius: size / 2 };

  if (uri && uri !== failedUri) {
    return (
      <Image
        source={{ uri }}
        style={[shape, styles.photo, { borderColor: color }]}
        // صور Google ترفض أحياناً الطلبات التي تحمل عنوان الصفحة على الويب
        referrerPolicy="no-referrer"
        onError={() => setFailedUri(uri)}
      />
    );
  }
  return (
    <View style={[shape, styles.placeholder, { backgroundColor: background }]}>
      <User size={Math.round(size * 0.5)} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderWidth: 1.5 },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
});
