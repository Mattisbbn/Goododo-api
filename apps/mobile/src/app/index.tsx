import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const isDark = useColorScheme() === 'dark';

  return (
    <SafeAreaView style={[styles.page, isDark && styles.darkPage]}>
      <StatusBar style="auto" />
      <Text accessibilityRole="header" style={[styles.title, isDark && styles.darkTitle]}>
        Goododo
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#ffffff',
  },
  darkPage: {
    backgroundColor: '#111111',
  },
  title: {
    color: '#111111',
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
  },
  darkTitle: {
    color: '#ffffff',
  },
});
