import { NextRequest, NextResponse } from 'next/server';
import { initializeDatabase } from '@/lib/db';

// POST - Inicializar las tablas del catálogo en la base de datos
export async function POST() {
  try {
    await initializeDatabase();
    return NextResponse.json({ message: 'Base de datos inicializada correctamente' });
  } catch (error) {
    console.error('Error al inicializar base de datos:', error);
    return NextResponse.json({ error: 'Error al inicializar base de datos' }, { status: 500 });
  }
}
