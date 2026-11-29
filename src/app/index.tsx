// ============================================================================
// ATELIER 3D — ENTRY ROUTE REDIRECT TO 3D VIRTUAL FITTING STUDIO
// File: src/app/index.tsx
// ============================================================================

import React from 'react';
import { Redirect } from 'expo-router';

export default function IndexRedirect() {
  return <Redirect href="/(client)/studio" />;
}
