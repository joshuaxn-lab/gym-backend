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
// 🏋️ RUTINAS BASE
// ======================================================
app.post('/rutinas', async (req, res) => {
  const { nombre, descripcion } = req.body;

  try {
    const { data, error } = await supabase
      .from('rutinas')
      .insert([{ nombre, descripcion }])
      .select()
      .single();

    if (error) throw error;

    res.json({ ok: true, rutina: data });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.post('/rutinas/dias', async (req, res) => {
  const { rutina_id, dia } = req.body;

  try {
    const { data, error } = await supabase
      .from('rutina_dias')
      .insert([{ rutina_id, dia }])
      .select()
      .single();

    if (error) throw error;

    res.json({ ok: true, dia: data });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.post('/rutinas/ejercicios', async (req, res) => {
  const { dia_id, nombre, musculo, series, repeticiones, peso } = req.body;

  try {
    const { data, error } = await supabase
      .from('rutina_ejercicios')
      .insert([{ dia_id, nombre, musculo, series, repeticiones, peso }])
      .select()
      .single();

    if (error) throw error;

    res.json({ ok: true, ejercicio: data });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

app.post('/rutinas/asignar', async (req, res) => {
  const { miembro_id, rutina_id } = req.body;

  try {
    await supabase
      .from('miembro_rutina')
      .insert([{ miembro_id, rutina_id }]);

    res.json({ ok: true });

  } catch (e) {
    res.status(500).json({ ok: false });
  }
});

// ======================================================
// 🧠 RUTINA SEMANAL AUTOMÁTICA (NUEVO PRO)
// ======================================================
app.post('/rutinas/crear-semanal', async (req, res) => {
  const { nombre } = req.body;

  try {
    const { data: rutina, error } = await supabase
      .from('rutinas')
      .insert([{ nombre, descripcion: "Split semanal automático" }])
      .select()
      .single();

    if (error) throw error;

    const rutina_id = rutina.id;

    const crearDia = async (dia, ejercicios) => {
      const { data: d } = await supabase
        .from('rutina_dias')
        .insert([{ rutina_id, dia }])
        .select()
        .single();

      for (let e of ejercicios) {
        await supabase.from('rutina_ejercicios').insert([{
          dia_id: d.id,
          ...e
        }]);
      }
    };

    const lunes = [
      { nombre: "Press banca", musculo: "Pecho", series: 4, repeticiones: "10", peso: "40kg" },
      { nombre: "Press militar", musculo: "Hombro", series: 4, repeticiones: "10", peso: "25kg" },
      { nombre: "Fondos", musculo: "Tríceps", series: 3, repeticiones: "12", peso: "peso corporal" }
    ];

    const martes = [
      { nombre: "Dominadas", musculo: "Espalda", series: 4, repeticiones: "10", peso: "peso corporal" },
      { nombre: "Remo con barra", musculo: "Espalda", series: 4, repeticiones: "10", peso: "40kg" },
      { nombre: "Curl bíceps", musculo: "Bíceps", series: 3, repeticiones: "12", peso: "15kg" }
    ];

    const miercoles = [
      { nombre: "Sentadilla", musculo: "Pierna", series: 4, repeticiones: "10", peso: "60kg" },
      { nombre: "Prensa", musculo: "Pierna", series: 4, repeticiones: "12", peso: "120kg" },
      { nombre: "Abdominales", musculo: "Abdomen", series: 4, repeticiones: "20", peso: "peso corporal" }
    ];

    await crearDia("Lunes", lunes);
    await crearDia("Martes", martes);
    await crearDia("Miércoles", miercoles);

    await crearDia("Jueves", lunes);
    await crearDia("Viernes", martes);
    await crearDia("Sábado", miercoles);

    res.json({ ok: true, rutina_id });

  } catch (e) {
    res.status(500).json({ ok: false, mensaje: e.message });
  }
});

app.get('/mis-rutinas/:miembro_id', async (req, res) => {
  const { miembro_id } = req.params;
 
  try {
    // 1. Obtener rutinas asignadas
    const { data: asignadas, error: e1 } = await supabase
      .from('miembro_rutina')
      .select('rutina_id')
      .eq('miembro_id', miembro_id);
 
    if (e1) throw e1;
    if (!asignadas || asignadas.length === 0) {
      return res.json({ ok: true, rutinas: [] });
    }
 
    const rutinaIds = asignadas.map(r => r.rutina_id);
 
    // 2. Cargar cada rutina con dias y ejercicios
    const rutinas = await Promise.all(
      rutinaIds.map(async (rid) => {
        const { data: rutina } = await supabase
          .from('rutinas')
          .select('*')
          .eq('id', rid)
          .single();
 
        const { data: dias } = await supabase
          .from('rutina_dias')
          .select('*')
          .eq('rutina_id', rid)
          .order('id', { ascending: true });
 
        const diasConEjercicios = await Promise.all(
          (dias || []).map(async (dia) => {
            const { data: ejercicios } = await supabase
              .from('rutina_ejercicios')
              .select('*')
              .eq('dia_id', dia.id)
              .order('id', { ascending: true });
 
            return { ...dia, ejercicios: ejercicios || [] };
          })
        );
 
        return { ...rutina, dias: diasConEjercicios };
      })
    );
 
    res.json({ ok: true, rutinas });
 
  } catch (e) {
    console.log('Error rutinas:', e.message);
    res.status(500).json({ ok: false, mensaje: e.message });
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
    // COBRAR
    // ======================================================

    if (tipo === 'sumar') {

      // SUMAR DÍAS
      fechaBase.setMonth(
        fechaBase.getMonth() + mesesNumero
      );

      // SUMAR DINERO
      let nuevoMonto = montoActual + (mesesNumero * 125);

      // ACTUALIZAR O CREAR PAGO

      if (pagos && pagos.length > 0) {

        await supabase
          .from('pagos')
          .update({
            monto: nuevoMonto
          })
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

      // ACTUALIZAR MIEMBRO

      await supabase
        .from('miembros')
        .update({
          nombre,
          fecha_vencimiento: fechaBase
            .toISOString()
            .split('T')[0]
        })
        .eq('id', id);

      return res.json({ ok: true });
    }

    // ======================================================
    // EDITAR
    // ======================================================

    if (tipo === 'reiniciar') {

      // meses actuales
      let mesesActuales = Math.round(montoActual / 125);

      // diferencia
      let diferencia = mesesNumero - mesesActuales;

      // AJUSTAR FECHA
      fechaBase.setMonth(
        fechaBase.getMonth() + diferencia
      );

      // AJUSTAR DINERO
      let nuevoMonto = montoActual + (diferencia * 125);

      // nunca menos de 0
      if (nuevoMonto < 0) {
        nuevoMonto = 0;
      }

      // nunca vencimiento negativo
      if (fechaBase < new Date()) {
        fechaBase = new Date();
      }

      // actualizar pago
      if (pagos && pagos.length > 0) {

        await supabase
          .from('pagos')
          .update({
            monto: nuevoMonto
          })
          .eq('id', pagos[0].id);

      }

      // actualizar miembro
      await supabase
        .from('miembros')
        .update({
          nombre,
          fecha_vencimiento: fechaBase
            .toISOString()
            .split('T')[0]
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
app.listen(3000, () => {
  console.log('Servidor GYM listo en puerto 3000 🔥');
});