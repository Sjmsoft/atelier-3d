// ============================================================================
// ATELIER 3D — ROLE-AWARE AUTHENTICATION & STUDIO ROLE SWITCHER
// File: src/app/(auth)/login.tsx
// Supports:
//   - Supabase Email/Password Sign-In & Sign-Up with Role provisioning
//     (`client`, `tailor`, `admin`)
//   - Instant 1-Tap Editorial Role Switcher for testing the 8-stage client,
//     master tailor, and workshop director workflows end-to-end.
// ============================================================================

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  isSupabaseConfigured,
  ProfileRow,
  supabase,
  UserRole,
} from '@/lib/supabase';
import { useAtelierStore } from '@/store/useAtelierStore';

export default function LoginScreen() {
  const router = useRouter();
  const currentUser = useAtelierStore((s) => s.currentUser);
  const setCurrentUser = useAtelierStore((s) => s.setCurrentUser);
  const switchActiveRole = useAtelierStore((s) => s.switchActiveRole);

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('alexander.sterling@savilerow.co.uk');
  const [password, setPassword] = useState('AtelierBespoke2026!');
  const [fullName, setFullName] = useState('Alexander Sterling');
  const [phone, setPhone] = useState('+44 7700 900412');
  const [selectedRole, setSelectedRole] = useState<UserRole>(currentUser.role);
  const [specialty, setSpecialty] = useState(
    'Master Cutter — Double-Breasted & Floating Canvas'
  );
  const [isLoading, setIsLoading] = useState(false);

  const navigateForRole = (role: UserRole) => {
    if (role === 'admin' || role === 'tailor') {
      router.replace('/(admin)/workshop');
    } else {
      router.replace('/(client)/studio');
    }
  };

  const handleInstantRoleSwitch = (role: UserRole) => {
    setSelectedRole(role);
    switchActiveRole(role);
    navigateForRole(role);
  };

  const handleAuthSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(
        'Credentials Required',
        'Please enter your studio email and password.'
      );
      return;
    }

    setIsLoading(true);
    try {
      if (isSupabaseConfigured) {
        if (mode === 'signup') {
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                full_name: fullName.trim(),
                role: selectedRole,
                phone: phone.trim(),
                specialty: selectedRole === 'tailor' ? specialty : null,
              },
            },
          });

          if (error) throw error;

          if (data.user) {
            const profile: ProfileRow = {
              id: data.user.id,
              full_name: fullName.trim(),
              role: selectedRole,
              specialty: selectedRole === 'tailor' ? specialty : null,
              phone: phone.trim(),
              created_at: new Date().toISOString(),
            };
            await supabase.from('profiles').upsert(profile);
            setCurrentUser(profile);
            navigateForRole(selectedRole);
            return;
          }
        } else {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (error) throw error;

          if (data.user) {
            const { data: profileData } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', data.user.id)
              .single();

            if (profileData) {
              setCurrentUser(profileData);
              navigateForRole(profileData.role);
              return;
            }
          }
        }
      }

      // Studio Session Provisioning (works seamlessly with or without remote env)
      const fallbackProfile: ProfileRow = {
        id:
          selectedRole === 'admin'
            ? 'admin-savile-director'
            : selectedRole === 'tailor'
            ? 'tailor-savile-01'
            : 'client-alexander-01',
        full_name:
          mode === 'signup'
            ? fullName
            : selectedRole === 'admin'
            ? 'Victoria Kensington (Atelier Director)'
            : selectedRole === 'tailor'
            ? 'Lord Julian Vance'
            : 'Alexander Sterling',
        role: selectedRole,
        specialty: selectedRole === 'tailor' ? specialty : null,
        phone,
        created_at: new Date().toISOString(),
      };

      setCurrentUser(fallbackProfile);
      navigateForRole(selectedRole);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to authenticate session.';
      Alert.alert('Authentication Notice', msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Editorial Hero Card */}
      <View style={styles.heroCard}>
        <Text style={styles.overline}>SAVILE ROW • MILANO • LAGOS</Text>
        <Text style={styles.title}>Atelier 3D Concierge Access</Text>
        <Text style={styles.subtitle}>
          Role-Based Access Control (RBAC) for Bespoke Clients, Master Tailors,
          and Workshop Directors.
        </Text>

        {/* Active Profile Indicator */}
        <View style={styles.activeSessionBox}>
          <View>
            <Text style={styles.sessionLabel}>ACTIVE STUDIO IDENTITY</Text>
            <Text style={styles.sessionName}>{currentUser.full_name}</Text>
            <Text style={styles.sessionRole}>
              Role: {currentUser.role.toUpperCase()} • {currentUser.phone}
            </Text>
          </View>
        </View>
      </View>

      {/* Instant 1-Tap Role Switcher for End-to-End 8-Stage Verification */}
      <View style={styles.quickSwitchCard}>
        <Text style={styles.cardOverline}>
          INSTANT ROLE SWITCHER (STAGES 1–8 END-TO-END FLOW)
        </Text>
        <Text style={styles.cardHint}>
          Switch between Bespoke Client (Stages 1–5 & 7–8) and Admin Workshop
          Manager (Stage 6 Tailor Allocation) in one tap:
        </Text>

        <View style={styles.roleCardsRow}>
          <Pressable
            onPress={() => handleInstantRoleSwitch('client')}
            style={[
              styles.roleCard,
              currentUser.role === 'client' && styles.roleCardActive,
            ]}
          >
            <Text style={styles.roleIcon}>♛</Text>
            <Text style={styles.roleCardTitle}>Bespoke Client</Text>
            <Text style={styles.roleCardDesc}>
              3D Studio, Fit Heatmap, Live Tracking & Invoice PDF
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleInstantRoleSwitch('admin')}
            style={[
              styles.roleCard,
              currentUser.role === 'admin' && styles.roleCardActive,
            ]}
          >
            <Text style={styles.roleIcon}>❖</Text>
            <Text style={styles.roleCardTitle}>Workshop Admin</Text>
            <Text style={styles.roleCardDesc}>
              Allocate Master Tailors & Schedule Dispatch Dates
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleInstantRoleSwitch('tailor')}
            style={[
              styles.roleCard,
              currentUser.role === 'tailor' && styles.roleCardActive,
            ]}
          >
            <Text style={styles.roleIcon}>✂</Text>
            <Text style={styles.roleCardTitle}>Master Tailor</Text>
            <Text style={styles.roleCardDesc}>
              Inspect 3D Pattern Specs & Advance QC Stages
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Full Supabase Email/Password Authentication Form */}
      <View style={styles.authCard}>
        <View style={styles.modeToggleRow}>
          <Pressable
            onPress={() => setMode('signin')}
            style={[
              styles.modeTab,
              mode === 'signin' && styles.modeTabActive,
            ]}
          >
            <Text
              style={[
                styles.modeTabText,
                mode === 'signin' && styles.modeTabTextActive,
              ]}
            >
              SIGN IN
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('signup')}
            style={[
              styles.modeTab,
              mode === 'signup' && styles.modeTabActive,
            ]}
          >
            <Text
              style={[
                styles.modeTabText,
                mode === 'signup' && styles.modeTabTextActive,
              ]}
            >
              CREATE BESPOKE ACCOUNT
            </Text>
          </Pressable>
        </View>

        {mode === 'signup' && (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>FULL NAME / TITLE</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Lord / Lady / Client Name"
                placeholderTextColor="#6E6A63"
                style={styles.textInput}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>CONCIERGE PHONE</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+44 7700 900412"
                placeholderTextColor="#6E6A63"
                style={styles.textInput}
              />
            </View>
          </>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>ATELIER EMAIL ADDRESS</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="client@savilerow.co.uk"
            placeholderTextColor="#6E6A63"
            style={styles.textInput}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>PRIVATE PASSKEY</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••••••"
            placeholderTextColor="#6E6A63"
            style={styles.textInput}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>SELECT RBAC ROLE</Text>
          <View style={styles.rolePillsRow}>
            {(['client', 'admin', 'tailor'] as UserRole[]).map((r) => (
              <Pressable
                key={r}
                onPress={() => setSelectedRole(r)}
                style={[
                  styles.rolePill,
                  selectedRole === r && styles.rolePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.rolePillText,
                    selectedRole === r && styles.rolePillTextActive,
                  ]}
                >
                  {r.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {selectedRole === 'tailor' && (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>MASTER TAILOR SPECIALTY</Text>
            <TextInput
              value={specialty}
              onChangeText={setSpecialty}
              style={styles.textInput}
            />
          </View>
        )}

        <Pressable
          onPress={handleAuthSubmit}
          disabled={isLoading}
          style={styles.submitBtn}
        >
          {isLoading ? (
            <ActivityIndicator color="#121212" />
          ) : (
            <Text style={styles.submitBtnText}>
              {mode === 'signin'
                ? `AUTHENTICATE AS ${selectedRole.toUpperCase()} →`
                : `PROVISION ${selectedRole.toUpperCase()} PROFILE →`}
            </Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#121212',
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 48,
  },
  heroCard: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.35)',
    gap: 8,
  },
  overline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: '#FAF9F6',
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: '#A09C94',
    fontSize: 12,
    lineHeight: 18,
  },
  activeSessionBox: {
    marginTop: 6,
    backgroundColor: 'rgba(197, 160, 89, 0.12)',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.4)',
  },
  sessionLabel: {
    color: '#C5A059',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  sessionName: {
    color: '#FAF9F6',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  sessionRole: {
    color: '#D6D3CD',
    fontSize: 11,
    marginTop: 2,
  },
  quickSwitchCard: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#282830',
    gap: 10,
  },
  cardOverline: {
    color: '#C5A059',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  cardHint: {
    color: '#A09C94',
    fontSize: 12,
    lineHeight: 17,
  },
  roleCardsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  roleCard: {
    flex: 1,
    backgroundColor: '#121215',
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#27272F',
    gap: 4,
  },
  roleCardActive: {
    borderColor: '#C5A059',
    backgroundColor: 'rgba(197, 160, 89, 0.14)',
  },
  roleIcon: {
    color: '#C5A059',
    fontSize: 18,
  },
  roleCardTitle: {
    color: '#FAF9F6',
    fontSize: 12,
    fontWeight: '700',
  },
  roleCardDesc: {
    color: '#8E8A83',
    fontSize: 10,
    lineHeight: 14,
  },
  authCard: {
    backgroundColor: '#17171A',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#282830',
    gap: 13,
  },
  modeToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#111114',
    borderRadius: 10,
    padding: 3,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
  },
  modeTabActive: {
    backgroundColor: '#C5A059',
  },
  modeTabText: {
    color: '#8E8A83',
    fontSize: 11,
    fontWeight: '700',
  },
  modeTabTextActive: {
    color: '#121212',
    fontWeight: '800',
  },
  inputGroup: {
    gap: 5,
  },
  inputLabel: {
    color: '#A09C94',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.0,
  },
  textInput: {
    backgroundColor: '#111114',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#FAF9F6',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#292932',
  },
  rolePillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rolePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: '#111114',
    borderWidth: 1,
    borderColor: '#292932',
    alignItems: 'center',
  },
  rolePillActive: {
    backgroundColor: 'rgba(197, 160, 89, 0.22)',
    borderColor: '#C5A059',
  },
  rolePillText: {
    color: '#8E8A83',
    fontSize: 11,
    fontWeight: '700',
  },
  rolePillTextActive: {
    color: '#E5C98B',
  },
  submitBtn: {
    backgroundColor: '#C5A059',
    paddingVertical: 14,
    borderRadius: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtnText: {
    color: '#121212',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
});
