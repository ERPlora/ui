<script setup lang="ts">
// One size for every QR on a printed paper, the one VeriFactu's needs: the AEAT asks for 30 to 40 mm a side, and the
// image carries a white margin of two modules on each side that does not count, so at 35 mm the code itself measures
// 32 to 33 mm.
defineProps<{
  /** The QR's image, as a `data:` URL. */
  src: string;
  /** What the QR is, for whoever cannot see it. */
  alt: string;
}>();
</script>

<template>
  <img
    class="paper-qr-image"
    :src="src"
    :alt="alt"
  >
</template>

<style scoped>
.paper-qr-image {
  display: block;
  width: 35mm;
  height: 35mm;
}
</style>
