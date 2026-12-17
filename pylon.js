// Double-circuit suspension tower. +Y is up, conductors leave along ±Z.
// All connection points use the tower's local coordinates.
export function makePylon(THREE) {
  const group = new THREE.Group()
  group.name = 'Suspension tower'
  const tips = [], peaks = []
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
  const mix = (a, b, t) => a.clone().lerp(b, t)
  const signs = [-1, 1]
  const steel = new THREE.MeshPhongMaterial({ specular: 0xaecfff, shininess: 30 })
  const luminous = new THREE.MeshBasicMaterial({ toneMapped: false })
  const batches = []
  const batch = (name, geometry, material = steel) => {
    const parts = []
    batches.push({ name, geometry, material, parts })
    return (p, w, h, d, color, basis) => {
      const matrix = basis || new THREE.Matrix4()
      matrix.scale(V(w, h, d)).setPosition(p)
      parts.push([matrix, color])
    }
  }

  // Clipped edges catch the light along major columns and girders.
  const section = new THREE.Shape()
  section.moveTo(-.5, -.32)
  for (const [x, y] of [[-.32,-.5],[.32,-.5],[.5,-.32],[.5,.32],[.32,.5],[-.32,.5],[-.5,.32]])
    section.lineTo(x, y)
  section.closePath()
  const girder = batch('Galvanized beams', new THREE.ExtrudeGeometry(section, {
    depth: 1, bevelEnabled: false
  }).center())
  const box = batch('Bracing and fittings', new THREE.BoxGeometry())
  const bolt = batch('Anchor bolts', new THREE.CylinderGeometry(.5, .5, 1, 6))
  const skirt = batch('Glass bells', new THREE.CylinderGeometry(.28, .5, 1, 16))
  const rim = batch('Glass rims', new THREE.CylinderGeometry(.5, .5, 1, 16), luminous)
  const corona = batch('Grading rings', new THREE.TorusGeometry(.14, .013, 6, 24).rotateX(Math.PI / 2))
  const tube = batch('Conductor clamps', new THREE.CylinderGeometry(.5,.5,1,12).rotateX(Math.PI / 2))
  const rod = (a, b, width, color) => {
    const place = width >= .05 ? girder : box
    const delta = b.clone().sub(a)
    const up = Math.abs(delta.z) > Math.abs(delta.x) ? V(1,0,0) : V(0,0,1)
    const basis = new THREE.Matrix4().lookAt(b, a, up)
    place(mix(a, b, .5), width, width, delta.length() + width * .42, color, basis)
  }
  const silver = 0xb8d1eb, blue = 0x7fa6c9, shadow = 0x365573, zinc = 0x5882a7
  const levels = [
    // Elevation, half width, half depth.
    [.23,1.22,1.04], [1.78,.905,.77], [3.12,.63,.54], [4.62,.384,.34],
    [5.55,.36,.323], [6.42,.338,.306], [7.35,.315,.29], [8.22,.29,.27],
    [9.15,.26,.24], [9.89,.056,.056]
  ]
  const leg = (i, sx, sz) => {
    const [y,x,z] = levels[i]
    return V(sx * x, y, sz * z)
  }
  const corners = [[-1,1],[1,1],[1,-1],[-1,-1]]
  for (const [face, [sx,sz]] of corners.entries()) {
    const [tx,tz] = corners[(face + 1) % 4]
    const near = face < 2
    const base = leg(0,sx,sz)
    box(V(base.x,.094,base.z), .428,.188,.428,0x384755)
    box(V(base.x,.21,base.z), .337,.055,.337,zinc)
    for (const dx of signs) for (const dz of signs)
      bolt(V(base.x+.117*dx,.25,base.z+.117*dz), .042,.045,.042,blue)

    for (let i = 0; i < levels.length - 1; i++) {
      const a = leg(i,sx,sz), b = leg(i,tx,tz)
      const c = leg(i+1,sx,sz), d = leg(i+1,tx,tz)
      const width = i < 3 ? .084 - i*.009 : .058
      rod(a,c,width,sz > 0 ? silver : zinc)
      if (i > 0) {
        // Collar plates at each panel joint and cross ties on all four faces.
        box(a,width*1.55,width*2.6,width*1.55,sz > 0 ? blue : shadow)
        rod(a,b,i < 4 ? .054 : .04,near ? blue : shadow)
      }
      if (i === 0) {
        // Open base arch with paired triangular knee braces.
        const apex = mix(c,d,.5)
        for (const [foot,knee] of [[a,c],[b,d]]) {
          rod(foot,apex,.048,near ? blue : shadow)
          const inside = mix(foot,apex,.56)
          rod(inside,knee,.032,near ? zinc : shadow)
          rod(inside,mix(foot,knee,.56),.026,near ? blue : shadow)
        }
      } else {
        const brace = i < 3 ? .042 : .032
        rod(a,d,brace,near ? blue : shadow)
        rod(b,c,brace,near ? silver : shadow)
        // On a tapered panel the diagonal intersection lies above mid-height.
        const fraction = a.distanceTo(b) / (a.distanceTo(b) + c.distanceTo(d))
        const joint = mix(a,d,fraction)
        if (i < 3) {
          rod(mix(a,c,fraction),mix(b,d,fraction),.025,near ? zinc : shadow)
          for (const end of [a,b]) rod(mix(a,b,.5),mix(end,joint,.51),.023,near ? blue : shadow)
        }
        if (i < 8) box(joint,.067,.073,.067,near ? zinc : shadow)
      }
      // Step bolts alternate up the front left column.
      if (face === 0 && i < 8) {
        const count = Math.round((c.y - a.y) / .15)
        for (let step = 0; step < count; step++) {
          const p = mix(a,c,(step+.5)/count)
          rod(p,p.clone().add(V(step%2 ? .131 : -.131,0,0)),.016,blue)
        }
      }
    }
  }

  function insulator(x, y) {
    const point = dy => V(x,y-dy)
    // Suspension clevis and a stack of cap-and-pin insulator discs.
    box(point(.056),.089,.143,.073,blue)
    tube(point(.122),.072,.072,.115,shadow)
    rod(point(.129),point(.96),.046,silver)
    for (let k = 0; k < 11; k++) {
      const t = .185 + .064*k
      skirt(point(t),.206,.04,.206,0x4fa4bf)
      rim(point(t+.023),.206,.014,.206,k%2 ? 0x6beeff : 0x3dd2ff)
    }
    box(point(.895),.092,.094,.09,zinc)
    for (const s of signs) rod(point(.942),V(x+.136*s,y-.862),.018,blue)
    corona(point(.862),1,1,1,silver)
    tube(point(.99),.111,.111,.264,zinc)
    for (const s of signs) tube(V(x,y-.99,.102*s),.132,.132,.038,silver)
    tips.push(point(.99))
  }

  for (const [i,span] of [[3,2.68],[5,3.02],[7,2.46]]) {
    const y = levels[i][0]
    // Small grated maintenance decks project beyond the central truss.
    const width = levels[i][1] + .12, depth = levels[i][2] + .126
    for (const s of signs) {
      rod(V(-width,y,depth*s),V(width,y,depth*s),.039,s > 0 ? silver : shadow)
      for (let j = -3; j <= 3; j++) {
        const x = j * width/3
        rod(V(x,y,0),V(x,y,depth*s),.024,zinc)
      }
    }
    for (const side of signs) {
      const x = side*span
      for (const front of signs) {
        const root = leg(i,side,front), shoulder = leg(i+1,side,front)
        const end = V(x,y,front*.092), crown = V(x,y+.083,front*.092)
        const edge = front > 0 ? silver : zinc
        rod(root,end,.055,edge)
        rod(shoulder,crown,.054,edge)
        // Warren trusses taper in both height and depth toward the tip.
        let prev = shoulder
        for (const f of [.23,.43,.61,.76,.89,1]) {
          const p = prev.y > y ? mix(root,end,f) : mix(shoulder,crown,f)
          rod(prev,p,.031,front > 0 ? blue : shadow)
          rod(p,V(p.x,p.y,0),.023,zinc)
          if (f < .5) rod(p,prev.y > y ? mix(shoulder,crown,f) : mix(root,end,f),.021,
            front > 0 ? zinc : shadow)
          prev = p
        }
      }
      box(V(x,y+.036),.115,.133,.245,blue)
      insulator(x,y)
    }
  }

  peaks.push(V(0,9.86))
  tube(peaks[0],.094,.094,.29,blue)
  box(V(0,9.91),.174,.051,.174,zinc)
  rim(V(0,9.967),.078,.066,.078,0xff5245)
  for (const {name,geometry,material,parts} of batches) {
    const mesh = new THREE.InstancedMesh(geometry,material,parts.length)
    mesh.name = name
    parts.forEach(([m,c],i) => {
      mesh.setMatrixAt(i,m)
      mesh.setColorAt(i,new THREE.Color(c))
    })
    mesh.computeBoundingSphere()
    group.add(mesh)
  }

  const size = 64, pixels = new Uint8Array(size*size*4)
  for (let i = 0; i < size*size; i++) {
    const distance = Math.hypot(i%size-31.5,Math.floor(i/size)-31.5)/32
    const alpha = Math.max(0,1-distance)**4
    pixels.set([255,255,255,Math.round(255*alpha)],i*4)
  }
  const map = new THREE.DataTexture(pixels,size,size)
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
    map, color: 0xff2410, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  }))
  beacon.position.set(0,9.974,0)
  beacon.scale.setScalar(.89)
  beacon.name = 'Obstruction beacon'
  group.add(beacon)
  return { group, tips, peaks, beacon }
}
