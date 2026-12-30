/* Reads a STEP file inside the visitor's browser. Receives bytes, returns size and part count. */
/* global occtimportjs */
importScripts("occt/occt-import-js.js");

self.onmessage = function (event) {
  occtimportjs({ locateFile: function (name) { return "occt/" + name; } }).then(function (occt) {
    var result = occt.ReadStepFile(new Uint8Array(event.data), null);
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    (result.meshes || []).forEach(function (mesh) {
      var p = mesh.attributes.position.array;
      for (var i = 0; i < p.length; i++) {
        var axis = i % 3;
        if (p[i] < min[axis]) min[axis] = p[i];
        if (p[i] > max[axis]) max[axis] = p[i];
      }
    });
    if (!result.success || !isFinite(min[0])) throw new Error("unreadable");
    self.postMessage({ size: max.map(function (v, i) { return v - min[i]; }), bodies: result.meshes.length });
  }).catch(function () { self.postMessage({ error: true }); });
};
