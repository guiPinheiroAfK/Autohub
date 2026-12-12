import type { InstancedMesh, Material, Mesh, MeshBasicMaterial, Object3D } from "three"

/** Solta geometria, material e textura de tudo o que está pendurado em `raiz`. */
export function soltar(raiz: Object3D) {
  raiz.traverse((o) => {
    if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose()
    const m = o as Mesh
    m.geometry?.dispose()
    const mat = m.material as Material | Material[] | undefined
    for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) { (x as MeshBasicMaterial).map?.dispose(); x.dispose() }
  })
}
