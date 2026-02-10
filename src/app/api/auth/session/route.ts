import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'catalogo-datos-secret-key-change-in-production'
);

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('auth-token')?.value;

    if (!token) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    // Verificar token
    const { payload } = await jwtVerify(token, SECRET_KEY);

    return NextResponse.json({
      authenticated: true,
      user: {
        username: payload.username,
        userId: payload.userId,
        nombre: payload.nombre,
        email: payload.email,
        role: payload.role,
        areasNegocio: payload.areasNegocio || []
      }
    });
  } catch (error) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}
