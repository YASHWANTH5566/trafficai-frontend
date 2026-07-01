# Model Training Guide: Custom Vehicle Classes

Stock COCO-pretrained YOLOv8 (`yolov8s.pt`) detects `{car, bus, truck,
motorcycle, bicycle}` — nothing else. This system's emergency override and
auto-rickshaw counting need a model that actually emits
`ambulance` / `fire_truck` / `police_vehicle` / `auto_rickshaw` as class
labels. This doc walks through fine-tuning YOLOv8 to add them.

## 1. Get or build a labeled dataset

Options, roughly fastest-to-slowest:

- **Roboflow Universe** — search for "emergency vehicle detection," "Indian
  traffic vehicles," or "auto rickshaw detection"; several public datasets
  already have YOLO-format annotations for ambulances, fire trucks, police
  cars, and auto-rickshaws. Export in "YOLOv8" format directly.
- **Combine COCO subset + new classes** — keep using COCO's car/bus/truck/
  motorcycle images, and add a smaller custom-labeled set just for the new
  classes, so you don't need to re-annotate vehicles you already detect well.
- **Label your own footage** — use [Roboflow](https://roboflow.com) or
  [CVAT](https://www.cvat.ai/) to draw boxes on frames extracted from your own
  intersection cameras. Aim for at least 200–500 boxes per new class as a
  rough floor for a usable (not great) detector; 1000+ is meaningfully better.

## 2. Dataset YAML

```yaml
# dataset.yaml
path: /path/to/dataset
train: images/train
val: images/val
names:
  0: car
  1: bus
  2: truck
  3: motorcycle
  4: auto_rickshaw
  5: ambulance
  6: fire_truck
  7: police_vehicle
```

Class names here must exactly match `vehicle_classes` /
`emergency_classes` in `backend/app/core/config.py` (or you'll need to extend
`VehicleDetector._normalize_label`'s alias map to bridge them).

## 3. Fine-tune

```bash
pip install ultralytics
yolo task=detect mode=train \
  model=yolov8s.pt \
  data=dataset.yaml \
  epochs=100 \
  imgsz=640 \
  batch=16 \
  name=trafficai_v1
```

Starting from the pretrained `yolov8s.pt` checkpoint (transfer learning)
rather than training from scratch is strongly recommended — it converges far
faster and needs far less data, since the backbone already knows general
"vehicle-shaped object" features.

## 4. Evaluate

```bash
yolo task=detect mode=val model=runs/detect/trafficai_v1/weights/best.pt data=dataset.yaml
```

Pay particular attention to per-class precision/recall for `ambulance`,
`fire_truck`, and `police_vehicle` — these are the safety-critical classes.
A false negative (missed ambulance) means a real emergency vehicle doesn't get
priority; a false positive (car misclassified as ambulance) triggers an
unnecessary override. Given the asymmetry, prefer high recall on emergency
classes even at some cost to precision, and consider a confidence threshold
specifically for emergency classes higher than the default
`CONFIDENCE_THRESHOLD` used for ordinary vehicles, to balance the trade-off
the other way at decision time if false positives become a problem in
practice.

## 5. Deploy the fine-tuned weights

```bash
cp runs/detect/trafficai_v1/weights/best.pt backend/models/yolov8s.pt
```

Or point `MODEL_WEIGHTS` in `backend/.env` at the new file directly and leave
the original stock weights in place for comparison/rollback.

## 6. (Optional) Class-specific confidence thresholds

The current `VehicleDetector` applies one global `confidence_threshold` to all
classes. If emergency-class false positive/negative rates need separate
tuning per the note above, the cleanest extension point is
`VehicleDetector.detect()` in `backend/app/detection/detector.py`: filter
`emergency_classes` detections against a second, separately-configured
threshold after the initial NMS pass, rather than changing the global
`conf=` parameter passed into the model call.
