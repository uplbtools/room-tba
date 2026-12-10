export default class MapEditStore {
	constructor(private canEdit: () => boolean) {}

	private on = $state(false);

	get enabled() {
		return this.on && this.canEdit();
	}

	toggle = () => {
		this.on = !this.enabled;
	};

	close = () => {
		this.on = false;
	};
}
