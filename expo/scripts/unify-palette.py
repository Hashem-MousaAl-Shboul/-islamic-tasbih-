# توحيد ألوان التطبيق على لوحة شاشة التسبيح (غروب دافئ) بدل الأخضر والكحلي.
import re, glob
def sub(path, old, new, count=1):
    s = open(path).read()
    assert s.count(old) == count, (path, old, s.count(old))
    open(path, 'w').write(s.replace(old, new))

# 1) استبدال الأخضر والكحلي المكتوب يدوياً في كل الملفات
HEX = {
 '#1B4332':'#A9481C','#123126':'#7A3414','#DCEBE4':'#F9E0CB','#173B2D':'#371C0D','#0F2A1E':'#5A2A14',
 '#2D8B6F':'#B4561F','#1F6D56':'#8A3D1A','#238A86':'#C4603A','#176D69':'#96455E',
 '#10B981':'#C97A1E','#34D399':'#F09A66','#2E8B57':'#C97A1E','#1B6B3F':'#96590F','#1ABC9C':'#E08A52','#148F77':'#B4561F',
 '#A8F0C8':'#FFE1BE','#D0FFF5':'#FFE9D6',
 '#5D6F66':'#6B3D26','#46574F':'#6B3D26','#5A6B5E':'#6B3D26','#8A9B91':'#9A7462','#66756D':'#8A6A58',
 '#D9E1DC':'#EAD3BF','#E0E8E5':'#EAD3BF','#CBD5CE':'#E8D3C2','#B9C3BD':'#D5B7A2',
 '#F7F4EE':'#FDEFDF','#F5F1E8':'#FDEFDF','#FFFDF9':'#FFF9F0',
 '#0A1A14':'#1A100C','#1B1F2E':'#1A100C','#171C29':'#211510','#151A28':'#1A100C','#0F1628':'#1A100C','#0D1B2A':'#140C08',
 '#16213E':'#24160F','#0F172A':'#140C08','#161922':'#140C08','#1E2230':'#211510',
 '#232838':'#271912','#1A2340':'#271912','#2B3144':'#33221A','#2D3449':'#3D2A1F','#2D3142':'#3D2A1F','#353B4E':'#4A3024',
 '#0f3d2e':'#4A2010','#1a6b4a':'#7A3414','#1a8a6a':'#A9481C','#155e4a':'#5A2A14',
 '#D4A853':'#D9874D',
}
RGBA = {'27,67,50':'169,72,28','23,59,45':'55,28,13','10,26,20':'26,16,12','10, 26, 20':'26, 16, 12',
 '52, 211, 153':'240, 154, 102','23, 28, 41':'33, 21, 16','23,28,41':'33,21,16','27,31,46':'26,16,12',
 '35, 40, 56':'39, 25, 18','35,40,56':'39,25,18','212,168,83':'217,135,77','212, 168, 83':'217, 135, 77'}
files = [p for d in ('app','components','theme','constants','hooks') for p in glob.glob(d+'/**/*.ts*', recursive=True)
         if not p.endswith(('TasbihSceneCanvas.tsx','ColorThemePicker.tsx')) and 'translations' not in p]
for p in files:
    s = open(p).read(); n = s
    for a,b in HEX.items(): n = re.sub(re.escape(a)+r'(?![0-9A-Fa-f]{1}\b)', b, n, flags=re.I)
    for a,b in RGBA.items(): n = n.replace('rgba('+a+',', 'rgba('+b+',')
    if n != s: open(p,'w').write(n)

# 2) السمة: لون واحد ثابت للفاتح وللداكن
t = 'theme/ThemeProvider.tsx'
s = open(t).read()
a = s.index('function computePrimaryFromTheme'); b = s.index('const BACKGROUND_THEMES')
s = s[:a] + s[b:]
s = s.replace("  const primary = computePrimaryFromTheme(settings.colorTheme as ColorThemeKey | undefined, Colors.primary);\n", "")
a = s.index('  const backgroundTheme = useMemo('); b = s.index('  const fontSize = settings.fontSize')
s = s[:a] + "  // لون موحّد لكل التطبيق مأخوذ من شاشة التسبيح\n  const backgroundTheme = useMemo(() => computeBackgroundTheme('default', null), []);\n\n" + s[b:]
s = s.replace("    const accent = Colors.accent[settings?.colorTheme ?? 'gold'] ?? Colors.accent.gold;\n", "    const primary = dark ? '#F09A66' : Colors.primary;\n    const accent = { start: primary, end: dark ? '#C4603A' : Colors.primaryDark };\n")
s = s.replace("      accent: isGolden ? Colors.accent.gold : accent,", "      accent: isGolden ? Colors.accent.gold : accent,")
s = s.replace("      secondary: Colors.secondary,", "      secondary: isGolden ? Colors.secondary : dark ? '#F09A66' : '#C4603A',")
s = s.replace("      buttonBg: isGolden ? Colors.secondary : Colors.primary,", "      buttonBg: isGolden ? Colors.secondary : dark ? '#C4603A' : Colors.primary,")
s = s.replace("[settings?.theme, settings?.colorTheme, primary, scale, backgroundTheme]", "[settings?.theme, scale, backgroundTheme]")
s = s.replace("default: { type: 'solid', colors: ['#FDEFDF', '#FDEFDF']", "default: { type: 'solid', colors: ['#FDEFDF', '#FDEFDF']")
open(t,'w').write(s)

# 3) الشريط العلوي بلون الخلفية نفسه
h = 'components/UnifiedHeader.tsx'
s = open(h).read()
a = s.index('  const gradientColors'); b = s.index('  return (\n    <LinearGradient')
s = s[:a] + """  // لون واحد هو لون سماء شاشة التسبيح (أو ليلها في الداكن)
  const headerColor = isGolden ? '#0B0A07' : useDarkPalette ? '#1A100C' : '#FDEFDF';
  const textColor = isGolden ? Colors.golden.text : useDarkPalette ? '#FBEBD9' : '#371C0D';
  const subtitleColor = useDarkPalette || isGolden ? 'rgba(251, 235, 217, 0.75)' : '#6B3D26';
  const borderColor = useDarkPalette || isGolden ? 'rgba(251, 235, 217, 0.1)' : 'rgba(55, 28, 13, 0.1)';

""" + s[b:]
a = s.index('    <LinearGradient\n'); b = s.index('      style={[\n        styles.headerContainer', a)
s = s[:a] + '    <View\n' + s[b:]
s = s.replace("          borderBottomColor: borderColor,\n", "          borderBottomColor: borderColor,\n          backgroundColor: headerColor,\n")
s = s.replace('    </LinearGradient>', '    </View>').replace("import { LinearGradient } from 'expo-linear-gradient';\n", '')
a = s.index('                  backgroundColor: isGolden'); b = s.index('                },\n              ]}\n              hitSlop')
s = s[:a] + "                  backgroundColor: theme.primaryLight,\n                  borderColor: theme.border,\n" + s[b:]
s = s.replace("color={isGolden ? Colors.secondary : '#FFFFFF'}", "color={textColor}")
open(h,'w').write(s)

# 4) أيقونات الشريط العلوي تتبع السمة
for p in ['app/(tabs)/adhan.tsx','app/(tabs)/quran.tsx','app/(tabs)/qibla.tsx','app/quran-reader.tsx']:
    s = open(p).read()
    s = s.replace("color={isGolden ? '#FFD166' : '#FFFFFF'}", "color={theme.primary}").replace("color={theme.isGolden ? '#FFD166' : '#FFFFFF'}", "color={theme.primary}")
    s = s.replace("isAdhanPlaying ? accent : 'rgba(255,255,255,0.14)'", "isAdhanPlaying ? theme.primaryLight : theme.cardElevated")
    s = s.replace("[styles.headerCircle, { backgroundColor: 'rgba(255,255,255,0.14)' }]", "[styles.headerCircle, { backgroundColor: theme.cardElevated }]")
    s = s.replace("backgroundColor: 'rgba(255,255,255,0.14)',", "backgroundColor: 'rgba(217,135,77,0.18)',")
    open(p,'w').write(s)

sub('components/ThemedBackground.tsx', "colors: ['#24160F', '#140C08'] as const", "colors: ['#1A100C', '#1A100C'] as const")

# 5) إزالة اختيار الألوان والخلفيات من الإعدادات (لم يعد له أثر)
p = 'app/(tabs)/settings.tsx'; s = open(p).read()
i = s.index("{t('colorTheme') || 'الألوان والخلفيات'}")
start = s.rfind('<TouchableOpacity', 0, i); end = s.index('</TouchableOpacity>', i) + len('</TouchableOpacity>')
open('/tmp/_row','w').write(s[s.rfind('\n',0,start-200):end+200])
s = s[:start].rstrip() + '\n' + s[end:]
a = s.index('      <ColorThemePicker'); b = s.index('/>', s.index('onSelectBackground' if 'onSelectBackground' in s else 'currentBackground', a)) 
b = s.index('      <CompassStylePicker') if '      <CompassStylePicker' in s else s.index('<CompassStylePicker')
s = s[:a] + s[b:]
s = s.replace("import { ColorThemePicker } from '@/components/ColorThemePicker';\n", '')
open(p,'w').write(s)

# 6) مشهد التسبيح: نسخة ليلية
p = 'components/TasbihSceneCanvas.tsx'
sub(p, "import type { TasbihItem }", "import { useTheme } from '@/theme/ThemeProvider';\nimport type { TasbihItem }")
sub(p, """const INK = '#371C0D';
const RUST = '#A9481C';
""", """const DAY = {
  ink: '#371C0D', rust: '#A9481C', sub: '#6B3D26', pillText: '#5C4033',
  sky: ['#FDEFDF', '#FBD9B5', '#F3B682', '#E69A61'], ground: ['#D9874D', '#A95A27'], hill: '#DF8F55',
  chip: 'rgba(255, 249, 240, 0.75)', chipBorder: '#D5B7A2', ringBg: '#FBF0E2', ringBorder: '#7A3414', track: '#E4D2C0',
  back: '#6E4930', face: '#FBE3CB', ball: ['#8A817C', '#2E2826', '#0E0B0A'],
};
// ليل الصحراء: السماء العليا بلون خلفية بقية الشاشات
const NIGHT: typeof DAY = {
  ink: '#FBEBD9', rust: '#F09A66', sub: '#D5B7A2', pillText: '#EBD3C0',
  sky: ['#1A100C', '#24150E', '#3D2215', '#5A3019'], ground: ['#4A2814', '#24130A'], hill: '#4F2A17',
  chip: 'rgba(39, 25, 18, 0.82)', chipBorder: '#6B4433', ringBg: '#271912', ringBorder: '#C4603A', track: '#4A3024',
  back: '#B08568', face: '#371C0D', ball: ['#E8D5C4', '#A89080', '#5E4A3E'],
};
""")
sub(p, "  const [fontsLoaded]", "  const dark = useTheme().isDarkLike;\n  const c = dark ? NIGHT : DAY;\n  const [fontsLoaded]")
s = open(p).read()
for i,(old) in enumerate(DAY_OLD if False else []): pass
for k,v in enumerate(['#FDEFDF','#FBD9B5','#F3B682','#E69A61']): s = s.replace(f'stopColor="{v}"', f'stopColor={{c.sky[{k}]}}')
for k,v in enumerate(['#D9874D','#A95A27']): s = s.replace(f'stopColor="{v}"', f'stopColor={{c.ground[{k}]}}')
for k,v in enumerate(['#8A817C','#2E2826','#0E0B0A']): s = s.replace(f'stopColor="{v}"', f'stopColor={{c.ball[{k}]}}')
for a,b in [('fill="#DF8F55"','fill={c.hill}'),('stroke="#6E4930"','stroke={c.back}'),('stroke="#FBE3CB"','stroke={c.face}'),('fill="#FBE3CB"','fill={c.face}'),
            ('stroke="#E4D2C0"','stroke={c.track}'),('stroke={INK}','stroke={c.ink}'),('fill={INK}','fill={c.ink}'),('stroke={RUST}','stroke={c.rust}'),
            ('color: RUST','color: c.rust'),('styles.ink,','{ color: c.ink, textAlign: \'center\', includeFontPadding: false },'),
            ('styles.sub,','{ color: c.sub, includeFontPadding: false },'),('styles.pillText,','{ color: c.pillText, flexShrink: 1 },')]:
    assert a in s, a
    s = s.replace(a,b)
s = s.replace("<View style={styles.fill} onLayout", "<View style={[styles.fill, { backgroundColor: c.sky[2] }]} onLayout")
s = s.replace("style={[styles.pill, {", "style={[styles.pill, { backgroundColor: c.chip, borderColor: c.chipBorder,")
s = s.replace("[styles.ring, {", "[styles.ring, { backgroundColor: c.ringBg, borderColor: c.ringBorder,")
a = s.index("  pillText: { color"); b = s.index("  start: {", a); s = s[:a] + s[b:]
open(p,'w').write(s)

p = 'app/(tabs)/tasbih.tsx'
sub(p, 'style={[styles.menuBtn, { top: insets.top + 8 }]}', 'style={[styles.menuBtn, { top: insets.top + 8, backgroundColor: theme.card, borderColor: theme.border }]}')
sub(p, '<MoreHorizontal size={20} color="#5C4033" />', '<MoreHorizontal size={20} color={theme.text} />')

# 7) شاشات لم تكن تتبع السمة
p = 'app/index.tsx'
sub(p, "const BG_COLOR = '#1A100C';\n", "")
sub(p, "import { useAuthStore }", "import { useTheme } from '@/theme/ThemeProvider';\nimport { useAuthStore }")
sub(p, "  const router = useRouter();\n", "  const router = useRouter();\n  const theme = useTheme();\n")
sub(p, "<View style={styles.loader}", "<View style={[styles.loader, { backgroundColor: theme.background }]}")
sub(p, "    backgroundColor: BG_COLOR,\n", "")
p = 'app/+not-found.tsx'
sub(p, 'import { StyleSheet, Text, View } from "react-native";', 'import { StyleSheet, Text, View } from "react-native";\nimport { useTheme } from "@/theme/ThemeProvider";')
sub(p, "  console.log('[NotFound]", "  const theme = useTheme();\n  console.log('[NotFound]")
sub(p, '<View style={styles.container} testID', '<View style={[styles.container, { backgroundColor: theme.background }]} testID')
sub(p, '<Text style={styles.title}>', '<Text style={[styles.title, { color: theme.text }]}>')
p = 'app/_layout.tsx'
sub(p, 'const headerTint = tokens.mode === "dark" ? "#FFFFFF" : "#A9481C";', 'const headerTint = tokens.text;')
