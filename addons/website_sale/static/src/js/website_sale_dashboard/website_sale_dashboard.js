import { useService, useBus } from '@web/core/utils/hooks';
import { Component, onWillStart, onWillUpdateProps, useState } from '@odoo/owl';
import { DateFilterButton, DATE_OPTIONS } from './date_filter_button/date_filter_button';

export const DASHBOARD_CARD_COLORS = {
    'to_fulfill': 'purple',
    'to_confirm': 'orange',
    'to_invoice': 'cyan',
};

export const DASHBOARD_CARD_FILTERS = {
    'to_fulfill': ['to_fulfill', 'from_website', 'order_confirmed'],
    'to_confirm': ['to_confirm', 'from_website'],
    'to_invoice': ['to_invoice', 'from_website', 'order_confirmed'],
};

export const DEFAULT_FILTERS = ['from_website', 'order_confirmed'];

export class WebsiteSaleDashboard extends Component {
	static template = 'website_sale.WebsiteSaleDashboard';
	static props = { list: { type: Object, optional: true } };
	static components = { DateFilterButton };

	setup() {
		this.state = useState({
			eCommerceData: {},
			selectedDateFilter: DATE_OPTIONS[0],
			selectedCard: '',
		});
		this.orm = useService('orm');

		useBus(this.env.searchModel, 'update', () => {
            for (const [cardName, filters] of Object.entries(DASHBOARD_CARD_FILTERS)) {
                if (this.isSameFilter(filters)) {
                    return this.state.selectedCard = cardName;
                }
            }
            this.state.selectedCard = '';
		});

		onWillStart(async () => {
			await this.updateDashboardState();
		});
		onWillUpdateProps(async () => {
			await this.updateDashboardState();
		});
	}

	async updateDashboardState(filter = false) {
		if (filter) {
			this.state.selectedDateFilter = filter;
		}
		this.state.eCommerceData = await this.orm.call('sale.order', 'retrieve_dashboard', [
			this.state.selectedDateFilter.id,
		]);
	}

	handleCardClick(ev) {
        const cardName = ev.currentTarget.getAttribute('card_name');
		if (this.state.selectedCard === cardName) {  //clicked already selected card
			this.setFilters(DEFAULT_FILTERS);
		} else {  //clicked another card
			const filters = DASHBOARD_CARD_FILTERS[cardName];
            this.setFilters(filters);
		}
	}

	/**
	 * This method clears the current search query and activates
	 * the filters found in `filters`.
	 */
    setFilters(filters) {
        const searchItems = this.env.searchModel.getSearchItems((item) =>
			filters.includes(item.name)
		);
		this.env.searchModel.query = [];
		for (const item of searchItems) {
			this.env.searchModel.toggleSearchItem(item.id);
		}
    }

	isSameFilter(filters) {
		if (!filters) {
			return false;
		}
		const activeSearchFilterNames = this.env.searchModel
			.getSearchItems((el) => el.isActive && el.type === 'filter')
			?.map((el) => el.name)
			.sort();
		return (
			filters.length === activeSearchFilterNames?.length &&
			filters.sort().every((val, i) => val === activeSearchFilterNames[i])
		);
	}

	getPeriodCardClass(dataName) {
		if (this.state.eCommerceData['period_gain'][dataName] > 0) {
			return 'text-success';
		} else if (this.state.eCommerceData['period_gain'][dataName] < 0) {
			return 'text-danger';
		}
		return 'text-muted';
	}

	getDashboardCardAdditionalClass(cardName) {
		let dashboardCardClasses = [];
		const noData = this.state.eCommerceData['overall'][cardName] == 0;
		if (noData) {
			dashboardCardClasses.push('bg-secondary text-secondary-emphasis disabled');
		} else {
			dashboardCardClasses.push('o_dashboard_card_' + DASHBOARD_CARD_COLORS[cardName]);
		}
		if (this.state.selectedCard === cardName) {
			dashboardCardClasses.push('active');
		}
		return dashboardCardClasses.join(' ');
	}
}
