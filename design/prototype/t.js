class DCLogic{constructor(p){this.props=p;this.state={}}setState(){}}

class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { meal: 'dinner', on: { Noodles: true } };
  }
  renderVals() {
    const meal = this.state.meal;
    const on = this.state.on;
    const labels = ['Cozy', 'Fresh', 'Spicy', 'Quick', 'Cheap', 'Healthy', 'Noodles', 'Comfort'];
    return {
      isLunch: meal === 'lunch',
      isDinner: meal === 'dinner',
      lunchBg: meal === 'lunch' ? '#FFFBEB' : 'transparent',
      dinnerBg: meal === 'dinner' ? '#FFFBEB' : 'transparent',
      pickLunch: () => this.setState({ meal: 'lunch' }),
      pickDinner: () => this.setState({ meal: 'dinner' }),
      moods: labels.map((label) => ({
        label,
        on: !!on[label],
        bg: on[label] ? '#24459C' : '#FFFBEB',
        fg: on[label] ? '#FFFFFF' : '#1F2A44',
        border: on[label] ? '#24459C' : '#EBD58F',
        toggle: () => this.setState({ on: { ...on, [label]: !on[label] } }),
      })),
    };
  }
}

const c=new Component({});console.log(Object.keys(c.renderVals()).join(","));