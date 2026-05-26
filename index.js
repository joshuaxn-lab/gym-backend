const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(cors());
app.use(express.json());

const supabase = createClient(
  'https://bwoghrytolbcmsixnexm.supabase.co',
  'sb_publishable_gp8TaGHk8B9A_Y4kANZj-w_IBQI9ndY'
);

// ======================================================
// 🔐 LOGIN
// ======================================================
const usuariosAdmin = [
  { codigo: 'admin', contrasena: 'admin' },
  { codigo: 'joshua', contrasena: 'admin' },
];

app.post('/login', (req, res) => {
  const { codigo, contrasena } = req.body;
  const usuario = usuariosAdmin.find(u => u.codigo === codigo);

  if (!usuario || usuario.contrasena !== contrasena) {
    return res.json({ ok: false, mensaje: 'Credenciales inválidas' });
  }

  res.json({ ok: true, mensaje: 'Bienvenido ' + codigo });
});


// ======================================================
// 👤 MIEMBROS
// ======================================================
app.post('/registrar', async (req, res) => {
  const { nombre, codigo, contrasena, membresia } = req.body;

  const { error } = await supabase
    .from('miembros')
    .insert([{ nombre, codigo, contrasena, membresia }]);

  if (error) return res.json({ ok: false, mensaje: error.message });

  res.json({ ok: true });
});

app.get('/miembros', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('miembros')
      .select('*')
      .order('nombre', { ascending: true });

    if (error) throw error;

    const hoy = new Date();

    const lista = data.map(m => {
      const vencimiento = new Date(m.fecha_vencimiento);
      return {
        ...m,
        estatus: vencimiento >= hoy ? 'ACTIVO' : 'VENCIDO'
      };
    });

    res.json({ ok: true, miembros: lista });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.get('/miembro/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const { data, error } = await supabase
      .from('miembros')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;

    res.json({ ok: true, miembro: data });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});


// ======================================================
// 🏃 ASISTENCIAS
// ======================================================
app.post('/users', async (req, res) => {
  const { codigo } = req.body;

  try {
    const { data: usuario } = await supabase
      .from('miembros')
      .select('*')
      .eq('codigo', codigo.trim())
      .maybeSingle();

    if (!usuario) {
      return res.json({ ok: false, mensaje: "QR no registrado" });
    }

    await supabase.from('asistencias').insert([{
      usuario_id: usuario.id,
      nombre_usuario: usuario.nombre
    }]);

    res.json({ ok: true, usuario });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.get('/asistencias/:usuario_id', async (req, res) => {
  const { usuario_id } = req.params;

  try {
    const { data } = await supabase
      .from('asistencias')
      .select('fecha_asistencia')
      .eq('usuario_id', usuario_id)
      .order('fecha_asistencia', { ascending: false });

    const fechas = data.map(i => i.fecha_asistencia.split('T')[0]);
    const fechasUnicas = [...new Set(fechas)];

    res.json({ ok: true, fechas: fechasUnicas, racha: 0 });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.post('/asistencia-manual', async (req, res) => {
  const { usuario_id, nombre_usuario } = req.body;

  try {
    await supabase.from('asistencias').insert([{
      usuario_id,
      nombre_usuario
    }]);

    res.json({ ok: true });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});


// ======================================================
// 💰 MEMBRESÍAS
// ======================================================
app.post('/renovar', async (req, res) => {
  const { id, meses } = req.body;

  try {
    const { data: miembro } = await supabase
      .from('miembros')
      .select('fecha_vencimiento')
      .eq('id', id)
      .single();

    let base = new Date();
    const venc = new Date(miembro.fecha_vencimiento);

    if (venc > base) base = venc;

    base.setMonth(base.getMonth() + parseInt(meses));

    await supabase
      .from('miembros')
      .update({ fecha_vencimiento: base.toISOString().split('T')[0] })
      .eq('id', id);

    res.json({ ok: true });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.post('/editar-miembro', async (req, res) => {
  const { id, nombre, fecha_vencimiento } = req.body;

  try {
    await supabase
      .from('miembros')
      .update({ nombre, fecha_vencimiento })
      .eq('id', id);

    res.json({ ok: true });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.get('/ingresos-mes', async (req, res) => {
  try {
    const inicio = new Date();
    inicio.setDate(1);

    const { data } = await supabase
      .from('pagos')
      .select('monto')
      .gte('fecha_pago', inicio.toISOString());

    const total = data?.reduce((a, b) => a + b.monto, 0) || 0;

    res.json({ ok: true, total });

  } catch (e) {
    res.json({ ok: false, total: 0 });
  }
});


// ======================================================
// 🚀 SERVER
// ======================================================
// ======================================================
// 💳 ACTUALIZAR MEMBRESÍA + REGISTRAR PAGO
// ======================================================
// ======================================================
// 💰 ACTUALIZAR MEMBRESÍA (ARREGLADA)
// ======================================================
// ======================================================
// 💰 ACTUALIZAR MEMBRESÍA INTELIGENTE
// SI SUBE MESES = SUMA DINERO
// SI BAJA MESES = RESTA DINERO
// ======================================================
// ======================================================
// 💰 ACTUALIZAR MEMBRESÍA REAL
// ======================================================
// ======================================================
// 💰 ACTUALIZAR MEMBRESÍA FINAL
// ======================================================
// ======================================================
// 💰 ACTUALIZAR MEMBRESÍA + CAJA DINÁMICA
// ======================================================

app.post('/actualizar-membresia', async (req, res) => {
  const { id, nombre, meses, tipo } = req.body;

  try {
    const mesesNumero = parseInt(meses);
    const precioPorMes = 125;

    // ======================================================
    // OBTENER MIEMBRO
    // ======================================================
    const { data: socio, error } = await supabase
      .from('miembros')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !socio) {
      return res.json({
        ok: false,
        mensaje: 'Socio no encontrado'
      });
    }

    // ======================================================
    // FECHA BASE
    // ======================================================
    let fechaBase = new Date();

    if (socio.fecha_vencimiento) {
      const vencimiento = new Date(socio.fecha_vencimiento);

      if (vencimiento > fechaBase) {
        fechaBase = vencimiento;
      }
    }

    // ======================================================
    // OBTENER ÚLTIMO PAGO
    // ======================================================
    const { data: pagos } = await supabase
      .from('pagos')
      .select('*')
      .eq('miembro_id', id)
      .order('id', { ascending: false })
      .limit(1);

    let montoActual = 0;

    if (pagos && pagos.length > 0) {
      montoActual = pagos[0].monto;
    }

    // ======================================================
    // COBRAR / SUMAR
    // ======================================================
    if (tipo === 'sumar') {

      fechaBase.setMonth(fechaBase.getMonth() + mesesNumero);

      const nuevoMonto = montoActual + (mesesNumero * precioPorMes);

      if (pagos && pagos.length > 0) {
        await supabase
          .from('pagos')
          .update({ monto: nuevoMonto })
          .eq('id', pagos[0].id);
      } else {
        await supabase
          .from('pagos')
          .insert([{
            miembro_id: id,
            monto: nuevoMonto,
            fecha_pago: new Date().toISOString()
          }]);
      }

      await supabase
        .from('miembros')
        .update({
          nombre,
          fecha_vencimiento: fechaBase.toISOString().split('T')[0]
        })
        .eq('id', id);

      return res.json({ ok: true });
    }

    // ======================================================
    // EDITAR / REINICIAR (ARREGLADO)
    // ======================================================
    if (tipo === 'reiniciar') {

      const nuevoMonto = mesesNumero * precioPorMes;

      fechaBase = new Date();
      fechaBase.setMonth(fechaBase.getMonth() + mesesNumero);

      await supabase
        .from('pagos')
        .update({
          monto: nuevoMonto
        })
        .eq('id', pagos?.[0]?.id);

      await supabase
        .from('miembros')
        .update({
          nombre,
          fecha_vencimiento: fechaBase.toISOString().split('T')[0]
        })
        .eq('id', id);

      return res.json({ ok: true });
    }

    res.json({ ok: false });

  } catch (e) {
    console.log(e);

    res.status(500).json({
      ok: false,
      mensaje: e.message
    });
  }
});

app.get("/health", (req, res) => {
  res.status(200).send("ok");
});

// 🔥 Configuración dinámica de puerto adaptada para Render
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor GYM listo en puerto ${PORT} 🔥`);
});