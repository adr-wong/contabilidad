export interface EstadoCampo {
  readonly borrador: string;
  readonly sucio: boolean;
  readonly guardando: boolean;
  readonly error: string;
}
export interface SnapshotCampos<K extends string> {
  readonly campos: Record<K, EstadoCampo>;
  readonly ocupado: boolean;
  readonly eliminando: boolean;
  readonly confirmarEliminar: boolean;
  readonly errorEliminar: string;
}
const texto = (valor: unknown) => valor == null ? "" : String(valor);
const mapaVacio = <T>() => Object.create(null) as Record<string, T>;
const propio = (mapa: Readonly<Record<string, unknown>>, clave: string) => Object.hasOwn(mapa, clave);

export function crearStoreCampos<K extends string>(valores: Record<K, unknown>) {
  const campos = Object.keys(valores) as K[];
  const estados = mapaVacio<EstadoCampo>();
  const base = mapaVacio<string>();
  for (const campo of campos) {
    const valor = texto(valores[campo]);
    base[campo] = valor;
    estados[campo] = { borrador: valor, sucio: false, guardando: false, error: "" };
  }
  let snapshot: SnapshotCampos<K> = {
    campos: estados as Record<K, EstadoCampo>,
    ocupado: false,
    eliminando: false,
    confirmarEliminar: false,
    errorEliminar: "",
  };
  const listeners = new Set<() => void>();
  let lock = false;
  const publicar = () => listeners.forEach(listener => listener());
  const cambiar = (campo: K, cambios: Partial<EstadoCampo>) => {
    const siguientes: Record<string, EstadoCampo> = Object.assign(mapaVacio<EstadoCampo>(), snapshot.campos);
    const anterior = propio(siguientes, campo) ? siguientes[campo] : undefined;
    siguientes[campo] = {
      ...(anterior ?? { borrador: "", sucio: false, guardando: false, error: "" }),
      ...cambios,
    };
    snapshot = { ...snapshot, campos: siguientes as Record<K, EstadoCampo> };
    publicar();
  };
  return {
    subscribe(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot: () => snapshot,
    /**
     * Copia de los valores confirmados (persistidos o sincronizados desde las
     * props), sin borradores sucios. Los cuerpos PUT/PATCH deben reconstruirse
     * con esta copia y sobrescribir solo el campo que se está guardando: nunca
     * se persiste implícitamente el borrador de otro campo.
     *
     * El mapa no tiene prototipo para que claves como `__proto__`,
     * `constructor` o `toString` sean datos propios y no miembros heredados.
     */
    valoresConfirmados(): Readonly<Record<K, string>> {
      const copia = mapaVacio<string>();
      for (const campo of campos) copia[campo] = base[campo] ?? "";
      return copia as Record<K, string>;
    },
    editar(campo: K, borrador: string, disponible = true) {
      if (!disponible || lock || snapshot.ocupado) return false;
      const confirmado = propio(base, campo) ? base[campo] : "";
      cambiar(campo, { borrador, sucio: borrador !== confirmado, error: "" });
      return true;
    },
    sincronizar(nuevos: Record<K, unknown>) {
      const siguientes: Record<string, EstadoCampo> = Object.assign(mapaVacio<EstadoCampo>(), snapshot.campos);
      for (const campo of campos) {
        const estado = propio(siguientes, campo) ? siguientes[campo] : undefined;
        if (!estado || estado.sucio || estado.guardando) continue;
        base[campo] = propio(nuevos, campo) ? texto(nuevos[campo]) : "";
        siguientes[campo] = { ...estado, borrador: base[campo], error: "" };
      }
      snapshot = { ...snapshot, campos: siguientes as Record<K, EstadoCampo> }; publicar();
    },
    /**
     * Sincroniza un conjunto de claves que puede crecer o encoger entre
     * respuestas del servidor (p. ej. las cifras publicadas E7, cuyas claves no
     * están fijadas). Las claves nuevas se agregan limpias; las ausentes se
     * retiran solo si no tienen un borrador sucio ni un guardado en curso.
     *
     * Se usa `Object.hasOwn` en vez de `in`: nombres como `toString` o
     * `__proto__` existen en la cadena de prototipos y no deben impedir que una
     * clave realmente ausente se elimine.
     */
    sincronizarClaves(nuevos: Readonly<Record<string, unknown>>) {
      const siguientes: Record<string, EstadoCampo> = Object.assign(mapaVacio<EstadoCampo>(), snapshot.campos);
      for (const campo of [...campos]) {
        if (propio(nuevos, campo)) continue;
        const estado = propio(siguientes, campo) ? siguientes[campo] : undefined;
        if (estado && !estado.sucio && !estado.guardando) {
          delete siguientes[campo];
          delete base[campo];
          const indice = campos.indexOf(campo);
          if (indice >= 0) campos.splice(indice, 1);
        }
      }
      for (const clave of Object.keys(nuevos)) {
        const campo = clave as K;
        const estado = propio(siguientes, campo) ? siguientes[campo] : undefined;
        if (!estado) {
          base[campo] = texto(nuevos[clave]);
          siguientes[campo] = { borrador: base[campo], sucio: false, guardando: false, error: "" };
          campos.push(campo);
        } else if (!estado.sucio && !estado.guardando) {
          base[campo] = texto(nuevos[clave]);
          siguientes[campo] = { ...estado, borrador: base[campo], error: "" };
        }
      }
      snapshot = { ...snapshot, campos: siguientes as Record<K, EstadoCampo> }; publicar();
    },
    async guardar(campo: K, persistir: (valor: string) => Promise<void | string>, disponible = true) {
      const estado = propio(snapshot.campos, campo) ? snapshot.campos[campo] : undefined;
      if (!estado || !estado.sucio) return false;
      if (!disponible || lock || snapshot.ocupado) { cambiar(campo, { error: "Cambio pendiente: reintente cuando termine la otra operación" }); return false; }
      const valor = estado.borrador;
      lock = true;
      snapshot = { ...snapshot, ocupado: true }; cambiar(campo, { guardando: true, error: "" });
      try {
        const normalizado = await persistir(valor);
        base[campo] = normalizado ?? valor;
        cambiar(campo, { borrador: base[campo], guardando: false, sucio: false, error: "" });
        return true;
      } catch (error) {
        cambiar(campo, { guardando: false, sucio: true, error: error instanceof Error ? error.message : "No se pudo guardar" });
        return false;
      } finally {
        lock = false; snapshot = { ...snapshot, ocupado: false }; publicar();
      }
    },
    confirmarEliminar(valor: boolean) {
      if (lock || snapshot.eliminando) return;
      snapshot = { ...snapshot, confirmarEliminar: valor, ...(valor ? {} : { errorEliminar: "" }) }; publicar();
    },
    async eliminar(persistir: () => Promise<void>, disponible = true) {
      const actual = snapshot;
      if (!actual.confirmarEliminar || lock || actual.eliminando) return false;
      if (!disponible || actual.ocupado || campos.some(campo => {
        const estado = propio(actual.campos, campo) ? actual.campos[campo] : undefined;
        return !!estado && (estado.sucio || estado.guardando);
      })) {
        snapshot = { ...snapshot, errorEliminar: "Cambio pendiente: guarde o cancele la edición antes de eliminar" }; publicar();
        return false;
      }
      lock = true; snapshot = { ...snapshot, eliminando: true, errorEliminar: "" }; publicar();
      try {
        await persistir();
        snapshot = { ...snapshot, eliminando: false, confirmarEliminar: false }; publicar();
        return true;
      } catch (error) {
        snapshot = { ...snapshot, eliminando: false, errorEliminar: error instanceof Error ? error.message : "No se pudo eliminar" }; publicar();
        return false;
      } finally {
        lock = false; publicar();
      }
    },
  };
}
