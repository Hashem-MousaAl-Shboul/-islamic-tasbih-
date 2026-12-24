import { useRouter } from 'expo-router';
import { TasbihPage } from '@/components/TasbihPage';

export default function TasbihScreen() {
  const router = useRouter();
  return <TasbihPage onOpenStatistics={() => router.push('/statistics')} />;
}
